import { useSyncExternalStore } from 'react';
import type { Conf } from './sync';
import type { Item, State } from './types';

const EMPTY: State = {
  profile: { alpha: [], bottoms: [], waist: [], shoes: [], gender: 'all', budget: 80 },
  favs: [], closet: [], fits: [], searches: [],
  taste: { styles: ['baggy', 'china', 'berlin', 'opium', 'y2k'], up: [], down: [] },
};
let state = EMPTY;
/** Stand des Abgleichs. Wird immer zusammen mit dem Rest gespeichert, sonst sähe Fehlendes wie gelöscht aus. */
let extra: Conf | null = null;
const subs = new Set<() => void>();

// IndexedDB statt localStorage: Fotos aus dem Schrank sprengen sonst das 5-MB-Limit.
const db = new Promise<IDBDatabase>((ok, fail) => {
  const r = indexedDB.open('archive-library', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => fail(r.error);
});
let saveFailed = false;
let timer = 0;
let stored = new Map<string, string>();
const photosOf = (s: State) => new Map(s.closet.flatMap((o) => [['img:' + o.id, o.img], ['raw:' + o.id, o.raw ?? '']]).filter(([, v]) => v) as [string, string][]);
async function flush() {
  clearTimeout(timer); timer = 0;
  try {
    const d = await db;
    await new Promise<void>((ok, fail) => {
      const tx = d.transaction('kv', 'readwrite'), kv = tx.objectStore('kv');
      // Fotos einzeln ablegen: sonst schreibt jedes Verschieben im Fit den ganzen Schrank neu
      const now = photosOf(state);
      for (const [k, v] of now) if (stored.get(k) !== v) kv.put(v, k);
      for (const k of stored.keys()) if (!now.has(k)) kv.delete(k);
      kv.put({ ...state, closet: state.closet.map((o) => ({ ...o, img: '', raw: undefined })) }, 'state');
      if (extra) kv.put(extra, 'sync'); else kv.delete('sync');
      tx.oncomplete = () => { stored = now; ok(); }; tx.onerror = tx.onabort = () => fail(tx.error);
    });
    saveFailed = false;
  } catch {
    if (!saveFailed) toast('Speichern klappt gerade nicht. Vermutlich ist der Browser-Speicher voll oder im Privatmodus gesperrt.');
    saveFailed = true;
  }
}
const merge = (raw: Partial<State>): State => ({ ...EMPTY, ...raw, profile: { ...EMPTY.profile, ...raw.profile }, taste: { ...EMPTY.taste, ...raw.taste } });

export async function loadState() {
  try {
    const d = await db;
    const raw = await new Promise<State | undefined>((ok, fail) => {
      const q = d.transaction('kv').objectStore('kv').get('state');
      q.onsuccess = () => ok(q.result); q.onerror = () => fail(q.error);
    });
    stored = await new Promise<Map<string, string>>((ok, fail) => {
      const out = new Map<string, string>(), q = d.transaction('kv').objectStore('kv').openCursor();
      q.onsuccess = () => { const c = q.result; if (!c) return ok(out); if (c.key === 'sync') extra = c.value; else if (c.key !== 'state') out.set(String(c.key), c.value); c.continue(); };
      q.onerror = () => fail(q.error);
    });
    if (raw) state = merge({ ...raw, closet: raw.closet?.map((o) => ({ ...o, img: stored.get('img:' + o.id) ?? o.img, raw: stored.get('raw:' + o.id) ?? o.raw })) ?? [] });
    void navigator.storage?.persist?.();
  } catch { /* ohne Speicher läuft die App trotzdem */ }
  addEventListener('pagehide', () => { if (timer) void flush(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) void flush(); });
}
export function update(fn: (s: State) => Partial<State>) {
  state = { ...state, ...fn(state) };
  subs.forEach((f) => f());
  clearTimeout(timer);
  timer = window.setTimeout(flush, 250);
}
export const getExtra = () => extra;
export function setExtra(e: Conf | null, change?: (s: State) => State) {
  extra = e;
  if (change) return update(change);
  clearTimeout(timer);
  timer = window.setTimeout(flush, 250);
}
export const onChange = (f: () => void) => { subs.add(f); };
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const getState = () => state;
export const useStore = <T,>(sel: (s: State) => T): T => useSyncExternalStore(subscribe, () => sel(state));

export const setProfile = (p: Partial<State['profile']>) => update((s) => ({ profile: { ...s.profile, ...p } }));
export function toggleFav(item: Item) {
  const has = state.favs.some((f) => f.item.id === item.id);
  update((s) => ({ favs: has ? s.favs.filter((f) => f.item.id !== item.id) : [{ item, at: Date.now() }, ...s.favs] }));
}
export const uid = () => crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36);

export function exportState() {
  const url = URL.createObjectURL(new Blob([JSON.stringify({ app: 'archive-library', state })], { type: 'application/json' }));
  download(url, 'archive-library-backup.json');
}
export async function importState(file: File) {
  const raw = JSON.parse(await file.text());
  if (raw?.app !== 'archive-library' || !Array.isArray(raw.state?.fits) || !Array.isArray(raw.state?.closet) || !Array.isArray(raw.state?.favs)) throw new Error('format');
  update(() => merge(raw.state));
}
export function download(url: string, name: string) {
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

// Kurzmeldungen
let note: { id: number; text: string; action?: { label: string; run: () => void } } | null = null;
const noteSubs = new Set<() => void>();
export function toast(text: string, action?: { label: string; run: () => void }) {
  const id = Date.now();
  note = { id, text, action };
  noteSubs.forEach((f) => f());
  setTimeout(() => { if (note?.id === id) { note = null; noteSubs.forEach((f) => f()); } }, action ? 6000 : 3200);
}
export const useToast = () => useSyncExternalStore((f) => { noteSubs.add(f); return () => { noteSubs.delete(f); }; }, () => note);
