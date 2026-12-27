import type { Fav, Fit, Item, Own, SavedSearch, State } from './types';

/**
 * Der Stand als einzelne Einträge mit Zeitstempel. So lassen sich zwei Geräte zusammenführen:
 * Pro Eintrag gewinnt die neuere Änderung, Gelöschtes bleibt als leerer Eintrag stehen.
 */
export interface Rec { t: number; v?: unknown }
export type Recs = Record<string, Rec>;
export type Flat = Map<string, unknown>;

/** Fotos stehen als „#hash“ im Eintrag und liegen getrennt */
export function flatten(s: State, ref: (img: string) => string): Flat {
  const out: Flat = new Map();
  for (const [k, v] of Object.entries(s.profile)) out.set('profile:' + k, v);
  out.set('styles', s.taste.styles);
  s.taste.up.forEach((i) => out.set('up:' + i.id, i));
  s.taste.down.forEach((i) => out.set('down:' + i.id, i));
  s.favs.forEach((f) => out.set('fav:' + f.item.id, f));
  s.fits.forEach((f) => out.set('fit:' + f.id, f));
  s.searches.forEach((x) => out.set('search:' + x.id, x));
  s.closet.forEach((o) => out.set('own:' + o.id, { ...o, img: ref(o.img), ...(o.raw && { raw: ref(o.raw) }) }));
  return out;
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
/** Eigene Änderungen seit dem letzten Mal stempeln. `skip`: Einträge, die hier noch gar nicht angekommen sind. */
export function stamp(recs: Recs, now: Flat, skip: Set<string>, at = Date.now()): { recs: Recs; changed: boolean } {
  const out = { ...recs };
  let changed = false;
  for (const [k, v] of now) {
    if (skip.has(k) || v === undefined || (out[k] && out[k].v !== undefined && same(out[k].v, v))) continue;
    out[k] = { t: Math.max(at, (out[k]?.t ?? 0) + 1), v }; changed = true;
  }
  for (const k in out) if (out[k].v !== undefined && !now.has(k) && !skip.has(k)) { out[k] = { t: Math.max(at, out[k].t + 1) }; changed = true; }
  return { recs: out, changed };
}
const wins = (a: Rec, b: Rec | undefined) => !b || a.t > b.t || (a.t === b.t && (JSON.stringify(a.v) ?? '') > (JSON.stringify(b.v) ?? ''));
/** `fresh` = von außen neu, `ahead` = hier gibt es etwas, das drüben fehlt */
export function merge(mine: Recs, theirs: Recs): { recs: Recs; fresh: string[]; ahead: boolean } {
  const recs = { ...mine }, fresh: string[] = [];
  for (const k in theirs) if (wins(theirs[k], mine[k])) { recs[k] = theirs[k]; fresh.push(k); }
  return { recs, fresh, ahead: Object.keys(mine).some((k) => wins(mine[k], theirs[k])) };
}
const splitKey = (k: string) => { const n = k.indexOf(':'); return n < 0 ? [k, ''] : [k.slice(0, n), k.slice(n + 1)]; };
export const photoRefs = (r: Rec | undefined): string[] => { const o = r?.v as Own | undefined; return [o?.img, o?.raw].filter((x): x is string => typeof x === 'string' && x.startsWith('#')).map((x) => x.slice(1)); };

/** Einträge in den Stand übernehmen */
export function apply(s: State, recs: Recs, keys: string[], photo: (ref: string) => string): State {
  // Nur anfassen, was sich ändert: sonst springt die Bibliothek bei jedem Abgleich nach oben
  const out: State = { ...s, ...(keys.some((k) => k.startsWith('profile:')) && { profile: { ...s.profile } }), ...(keys.some((k) => /^(styles|up:|down:)/.test(k)) && { taste: { ...s.taste } }) };
  const list = <T,>(all: T[], id: (x: T) => string, key: string, v: T | undefined, order?: (x: T) => number) => {
    const at = all.findIndex((x) => id(x) === key);
    if (v === undefined) return at < 0 ? all : all.filter((_, n) => n !== at);
    if (at >= 0) return all.map((x, n) => (n === at ? v : x));
    const next = [v, ...all];
    return order ? next.map((x, n) => [x, n] as const).sort((a, b) => order(b[0]) - order(a[0]) || a[1] - b[1]).map(([x]) => x) : next;
  };
  const item = (i: Item) => i.id;
  for (const k of keys) {
    const [kind, id] = splitKey(k), v = recs[k]?.v;
    if (kind === 'profile') { if (v !== undefined) (out.profile as unknown as Record<string, unknown>)[id] = v; else if (id === 'body') delete out.profile.body; }
    else if (kind === 'styles') { if (Array.isArray(v)) out.taste.styles = v as string[]; }
    else if (kind === 'up') out.taste.up = list(out.taste.up, item, id, v as Item | undefined);
    else if (kind === 'down') out.taste.down = list(out.taste.down, item, id, v as Item | undefined);
    else if (kind === 'fav') out.favs = list(out.favs, (f) => f.item.id, id, v as Fav | undefined, (f) => f.at);
    else if (kind === 'fit') out.fits = list(out.fits, (f) => f.id, id, v as Fit | undefined);
    else if (kind === 'search') out.searches = list(out.searches, (x) => x.id, id, v as SavedSearch | undefined);
    else if (kind === 'own') { const o = v as Own | undefined; out.closet = list(out.closet, (x) => x.id, id, o && { ...o, img: photo(o.img), ...(o.raw && { raw: photo(o.raw) }) }, (x) => x.added); }
  }
  return out;
}
