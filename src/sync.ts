import { useSyncExternalStore } from 'react';
import { apply, flatten, merge, photoRefs, stamp, type Recs } from './records';
import { getExtra, getState, onChange, setExtra } from './store';

// Abgleich über private Gists im eigenen GitHub-Konto. Alles ist vor dem Hochladen verschlüsselt (AES-GCM),
// der Schlüssel liegt nur auf den verbundenen Geräten.
const API = 'https://api.github.com';
const FILE = 'archive-library-profil.txt';
const NOTE = 'Archive Library: verschlüsselter Abgleich, bitte nicht löschen';
const DAY = 864e5;

interface Pic { t: number; g?: string; f?: string; u?: string }
interface Doc { v: 1; recs: Recs; pics: Record<string, Pic> }
export interface Conf { token: string; key: string; gist: string; recs: Recs; pics: Record<string, Pic>; waiting: string[]; orphans: Record<string, number>; last: number; dirty: boolean }

type Phase = 'off' | 'busy' | 'ok' | 'offline' | 'auth' | 'gone' | 'error';
export interface Status { phase: Phase; last: number; waiting: number }
let status: Status = { phase: 'off', last: 0, waiting: 0 };
const subs = new Set<() => void>();
const tell = (phase: Phase) => { const c = getExtra(); status = { phase, last: c?.last ?? 0, waiting: c?.waiting.length ?? 0 }; subs.forEach((f) => f()); };
export const useSync = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => status);

export class SyncError extends Error { constructor(public kind: 'auth' | 'gone' | 'exists' | 'code' | 'net' | 'rights') { super(kind); } }

// ── Verschlüsselung ────────────────────────────────────
type Bytes = Uint8Array<ArrayBuffer>;
const toB64 = (b: Bytes) => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
const fromB64 = (s: string): Bytes => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const url64 = (s: string) => s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = (s: string) => s.replace(/-/g, '+').replace(/_/g, '/');
const keyOf = (k: string) => crypto.subtle.importKey('raw', fromB64(un64(k)), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function lock(key: string, data: Bytes) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyOf(key), data));
  const all = new Uint8Array(12 + box.length); all.set(iv); all.set(box, 12);
  return toB64(all);
}
async function unlock(key: string, text: string): Promise<Bytes> {
  const all = fromB64(text.trim());
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.subarray(0, 12) }, await keyOf(key), all.subarray(12)));
}
const pipe = async (b: Bytes, t: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(t)).arrayBuffer());
const pack = async (key: string, d: Doc) => lock(key, await pipe(new TextEncoder().encode(JSON.stringify(d)), new CompressionStream('gzip')));
const unpack = async (key: string, s: string): Promise<Doc> => JSON.parse(new TextDecoder().decode(await pipe(await unlock(key, s), new DecompressionStream('gzip'))));

// ── GitHub ─────────────────────────────────────────────
interface GistFile { content?: string; raw_url: string; truncated?: boolean }
interface Gist { id: string; files: Record<string, GistFile> }
let etag = '';
async function api(token: string, path: string, method = 'GET', body?: unknown, ifNew = false): Promise<Gist | Gist[] | null> {
  let r: Response;
  try {
    r = await fetch(API + path, {
      method, cache: 'no-store', signal: AbortSignal.timeout(60_000), body: body ? JSON.stringify(body) : undefined,
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', ...(body ? { 'Content-Type': 'application/json' } : {}), ...(ifNew && etag ? { 'If-None-Match': etag } : {}) },
    });
  } catch { throw new SyncError('net'); }
  if (r.status === 304 || r.status === 204) return null;
  if (r.status === 401) throw new SyncError('auth');
  // GitHub antwortet mit 403 bei fehlendem Recht, aber auch, wenn es zu schnell geht
  if (r.status === 429 || (r.status === 403 && (r.headers.get('retry-after') || r.headers.get('x-ratelimit-remaining') === '0' || /rate limit/i.test(await r.clone().text())))) throw new SyncError('net');
  if (r.status === 403) throw new SyncError('rights');
  if (r.status === 404) throw new SyncError(method === 'POST' ? 'rights' : 'gone');
  if (!r.ok) throw new SyncError('net');
  if (ifNew) etag = r.headers.get('etag') ?? '';
  return r.json();
}
async function fileText(f: GistFile): Promise<string> {
  if (f.content && !f.truncated) return f.content;
  const r = await fetch(f.raw_url, { cache: 'no-store', signal: AbortSignal.timeout(60_000) }).catch(() => { throw new SyncError('net'); });
  if (!r.ok) throw new SyncError('net');
  return r.text();
}

// ── Fotos ──────────────────────────────────────────────
const hashes = new Map<string, string>();
const photos = new Map<string, string>();
const isPhoto = (s?: string): s is string => !!s && s.startsWith('data:');
async function hashAll() {
  const live = new Set<string>();
  for (const o of getState().closet) for (const p of [o.img, o.raw]) if (isPhoto(p)) {
    live.add(p);
    if (hashes.has(p)) continue;
    const h = url64(toB64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(p))))).slice(0, 22);
    hashes.set(p, h); photos.set(h, p);
  }
  for (const [p, h] of hashes) if (!live.has(p)) { hashes.delete(p); photos.delete(h); }
}
/** Zwischen Hashen und Lesen kann ein neues Foto dazukommen: dann lieber noch mal */
async function snapshot() {
  for (;;) {
    await hashAll();
    let missing = false;
    const flat = flatten(getState(), (p) => { if (!isPhoto(p)) return p; const h = hashes.get(p); if (!h) missing = true; return '#' + h; });
    if (!missing) return flat;
  }
}
async function loadPhoto(c: Conf, h: string): Promise<string> {
  const have = photos.get(h);
  if (have) return have;
  const p = c.pics[h];
  if (!p?.g || !p.f) throw new SyncError('gone');
  const read = async (text: string) => {
    const b = await unlock(c.key, text), cut = b.indexOf(0);
    return `data:${new TextDecoder().decode(b.subarray(0, cut))};base64,${toB64(b.subarray(cut + 1))}`;
  };
  try {
    const r = await fetch(p.u!, { signal: AbortSignal.timeout(60_000) });
    if (!r.ok) throw 0;
    return await read(await r.text());
  } catch { // Direktlink klappt nicht: über die Schnittstelle holen
    const g = await api(c.token, `/gists/${p.g}`) as Gist, f = g.files[p.f];
    if (!f) throw new SyncError('gone');
    return read(await fileText(f));
  }
}
async function uploadPhotos(c: Conf) {
  const need = [...new Set(Object.values(c.recs).flatMap(photoRefs))].filter((h) => !c.pics[h]?.g && photos.has(h));
  while (need.length) {
    const files: Record<string, { content: string }> = {}, names = new Map<string, string>();
    let size = 0;
    while (need.length && size < 3e6 && names.size < 20) {
      const h = need.shift()!, src = photos.get(h)!, comma = src.indexOf(',');
      const mime = new TextEncoder().encode(src.slice(5, src.indexOf(';'))), body = fromB64(src.slice(comma + 1));
      const all = new Uint8Array(mime.length + 1 + body.length); all.set(mime); all.set(body, mime.length + 1);
      const content = await lock(c.key, all), name = `foto-${h}.txt`;
      files[name] = { content }; names.set(name, h); size += content.length;
    }
    const g = await api(c.token, '/gists', 'POST', { description: NOTE, public: false, files }) as Gist;
    for (const [f, h] of names) c.pics[h] = { t: Date.now(), g: g.id, f, u: g.files[f].raw_url };
    save(c);
  }
}
/** Fotos, die seit einem Tag nirgends mehr vorkommen, auch online löschen */
async function sweep(c: Conf) {
  const used = new Set(Object.values(c.recs).flatMap(photoRefs)), now = Date.now();
  const old: string[] = [];
  for (const h in c.pics) {
    if (!c.pics[h].g || used.has(h)) { delete c.orphans[h]; continue; }
    c.orphans[h] ??= now;
    if (now - c.orphans[h] > DAY) old.push(h);
  }
  for (const h of old.slice(0, 5)) {
    const { g, f } = c.pics[h];
    const alone = !Object.entries(c.pics).some(([x, p]) => x !== h && p.g === g);
    try { await (alone ? api(c.token, `/gists/${g}`, 'DELETE') : api(c.token, `/gists/${g}`, 'PATCH', { files: { [f!]: null } })); } catch (e) { if (!(e instanceof SyncError) || e.kind !== 'gone') throw e; }
    c.pics[h] = { t: now }; delete c.orphans[h]; c.dirty = true;
  }
}

// ── Ablauf ─────────────────────────────────────────────
const save = (c: Conf) => setExtra({ ...c });
let running: Promise<void> | null = null;
let again = false;
/** Einmal abgleichen. Läuft schon einer, folgt danach noch einer. */
export function syncNow(): Promise<void> {
  if (!getExtra()) return Promise.resolve();
  if (running) { again = true; return running; }
  running = cycle().finally(() => { running = null; if (again) { again = false; soon(300); } });
  return running;
}
async function cycle() {
  const start = getExtra()!;
  const c: Conf = { ...start, pics: { ...start.pics }, orphans: { ...start.orphans } };
  const current = () => getExtra()?.gist === c.gist && getExtra()?.key === c.key;
  if (status.phase !== 'ok') tell('busy');
  try {
    const own = stamp(c.recs, await snapshot(), new Set(c.waiting));
    c.recs = own.recs; c.dirty ||= own.changed;
    if (!current()) return;
    save(c);
    const g = await api(c.token, `/gists/${c.gist}`, 'GET', undefined, true) as Gist | null;
    let fresh: string[] = [];
    if (g) {
      if (!g.files[FILE]) throw new SyncError('gone');
      const doc = await unpack(c.key, await fileText(g.files[FILE])).catch((e) => { etag = ''; throw e instanceof SyncError ? e : new SyncError('code'); });
      const m = merge(c.recs, doc.recs);
      c.recs = m.recs; fresh = m.fresh; c.dirty = m.ahead;
      for (const h in doc.pics) if (!c.pics[h] || doc.pics[h].t > c.pics[h].t) c.pics[h] = doc.pics[h];
      for (const h in c.pics) if (!doc.pics[h] || c.pics[h].t > doc.pics[h].t) c.dirty = true;
    }
    // Erst übernehmen, wenn auch die Fotos da sind
    const todo = [...new Set([...fresh, ...c.waiting])], ready: string[] = [], got = new Map<string, string>();
    c.waiting = [];
    let next = 0;
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (next < todo.length) {
        const k = todo[next++];
        try { for (const h of photoRefs(c.recs[k])) got.set(h, got.get(h) ?? await loadPhoto(c, h)); ready.push(k); } catch { c.waiting.push(k); }
      }
    }));
    if (!current()) return;
    if (ready.length) {
      // Was inzwischen hier geändert wurde, nicht mit dem älteren Stand überschreiben
      const mid = stamp(c.recs, await snapshot(), new Set([...ready, ...c.waiting]));
      c.recs = mid.recs; c.dirty ||= mid.changed;
      setExtra({ ...c }, (s) => apply(s, c.recs, ready, (r) => (r.startsWith('#') ? got.get(r.slice(1)) ?? '' : r)));
    } else save(c);
    if (c.dirty) await uploadPhotos(c);
    await sweep(c);
    if (c.dirty) {
      if (!current()) return;
      await api(c.token, `/gists/${c.gist}`, 'PATCH', { files: { [FILE]: { content: await pack(c.key, { v: 1, recs: c.recs, pics: c.pics }) } } });
      c.dirty = false; etag = '';
    }
    if (!current()) return;
    c.last = Date.now();
    save(c); tell('ok');
  } catch (e) {
    etag = '';
    if (!current()) return;
    save(c);
    const kind = e instanceof SyncError ? e.kind : 'error';
    tell(kind === 'auth' || kind === 'rights' ? 'auth' : kind === 'gone' ? 'gone' : kind === 'net' ? 'offline' : 'error');
  }
}
let timer = 0;
function soon(ms: number) { clearTimeout(timer); timer = window.setTimeout(() => void syncNow(), ms); }
export function startSync() {
  if (getExtra()) tell('ok');
  onChange(() => { if (getExtra()) soon(2000); });
  const look = () => { if (!document.hidden && navigator.onLine && getExtra()) void syncNow(); };
  setInterval(look, 8_000);
  addEventListener('online', look); addEventListener('focus', look);
  document.addEventListener('visibilitychange', () => { if (getExtra() && (document.hidden ? status.phase === 'ok' : true)) void syncNow(); });
  look();
}

// ── Einrichten ─────────────────────────────────────────
const fresh = (token: string, key: string, gist: string): Conf => ({ token, key, gist, recs: {}, pics: {}, waiting: [], orphans: {}, last: 0, dirty: true });
/** Neues Profil im GitHub-Konto anlegen, mit allem, was auf diesem Gerät liegt */
export async function createProfile(token: string, force = false) {
  const list = await api(token, '/gists?per_page=100') as Gist[];
  if (!force && list.some((g) => g.files[FILE])) throw new SyncError('exists');
  const key = url64(toB64(crypto.getRandomValues(new Uint8Array(16))));
  const g = await api(token, '/gists', 'POST', { description: NOTE, public: false, files: { [FILE]: { content: await pack(key, { v: 1, recs: {}, pics: {} }) } } }) as Gist;
  etag = '';
  setExtra(fresh(token, key, g.id));
  await syncNow();
}
export const pairCode = () => { const c = getExtra()!; return url64(btoa(`${c.gist}.${c.key}.${c.token}`)); };
export const pairLink = () => `${location.origin}${location.pathname}#/koppeln/${pairCode()}`;
function readCode(text: string) {
  try {
    const m = atob(un64(text.trim().replace(/^.*koppeln\//, ''))).match(/^([\da-f]{8,64})\.([\w-]{22})\.([\w-]{20,255})$/);
    if (m) return { gist: m[1], key: m[2], token: m[3] };
  } catch { /* unten */ }
  throw new SyncError('code');
}
/** Dieses Gerät an ein bestehendes Profil hängen: beide Schränke werden zusammengelegt */
export async function joinProfile(text: string) {
  const { gist, key, token } = readCode(text);
  const old = getExtra();
  if (old?.gist === gist && old.key === key) { setExtra({ ...old, token }); etag = ''; return syncNow(); }
  const g = await api(token, `/gists/${gist}`) as Gist;
  if (!g.files[FILE]) throw new SyncError('gone');
  const doc = await unpack(key, await fileText(g.files[FILE])).catch((e) => { throw e instanceof SyncError ? e : new SyncError('code'); });
  await running;
  // Gibt es etwas auf beiden Seiten, gilt das bestehende Profil
  const c = fresh(token, key, gist), flat = await snapshot(), now = Date.now();
  for (const [k, v] of flat) if (v !== undefined) c.recs[k] = { t: doc.recs[k] || /^(profile:|styles)/.test(k) ? 1 : now, v };
  etag = '';
  setExtra(c);
  await syncNow();
}
export function leaveProfile() { setExtra(null); etag = ''; tell('off'); }
/** Alles in einem Rutsch neu lesen, z. B. nach einem Fehler */
export const retry = () => { etag = ''; void syncNow(); };
