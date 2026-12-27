import { PATTERNS, STYLES, byId, catalog, fits, genderOk, hash, shopOf, weights, words } from './catalog';
import type { Item, State } from './types';

/** Merkmale eines Teils mit Gewicht: Stil zählt am meisten, dann Art, Farbe, Wörter, Shop */
function features(i: Pick<Item, 't' | 'k' | 'y' | 'f' | 's' | 'c' | 'a' | 'v'>): [string, number][] {
  const W = weights();
  return [
    ...i.y.map((y) => ['#' + y, 1] as [string, number]), ['k:' + (i.k || i.c), 0.8], ...i.f.slice(0, 2).map((f) => ['@' + f, 0.6] as [string, number]),
    ...(i.a ?? []).map((a) => ['~' + a, 0.6] as [string, number]), ...(i.v ? [['mega', 0.8] as [string, number]] : []),
    ...words(i).filter((w) => (W.get(w) ?? 0) > 1.5).slice(0, 5).map((w) => ['w:' + w, 0.35] as [string, number]), ...(i.s ? [['s:' + i.s, 0.4] as [string, number]] : []),
  ];
}
export type Prefs = Map<string, number>;
export function learn(s: Pick<State, 'taste' | 'favs' | 'fits' | 'closet'>): Prefs {
  const p: Prefs = new Map();
  const add = (i: Parameters<typeof features>[0], w: number) => { for (const [k, f] of features(i)) p.set(k, (p.get(k) ?? 0) + w * f); };
  for (const y of s.taste.styles) p.set('#' + y, 4);
  s.taste.up.forEach((i) => add(i, 1));
  s.taste.down.forEach((i) => add(i, -1));
  s.favs.forEach((f) => add(f.item, 1.5));
  const worn = new Set(s.fits.flatMap((f) => f.pieces.filter((x) => !x.own).map((x) => x.ref)));
  worn.forEach((id) => { const i = byId.get(id); if (i) add(i, 0.7); });
  s.closet.forEach((o) => add({ t: o.name, k: '', c: o.c, y: [], f: o.color ? [o.color] : [], s: '' }, 0.7));
  return p;
}
export const score = (i: Item, p: Prefs) => features(i).reduce((n, [k, w]) => { const v = p.get(k) ?? 0; return n + (w * v) / (2.5 + Math.abs(v)); }, 0);

/** Nach Punktzahl sortieren und Shops und Arten abwechseln, damit nicht zehnmal dasselbe kommt */
function spread(list: (readonly [number, Item])[]): Item[] {
  const shop = new Map<string, number>(), kind = new Map<string, number>();
  return list.sort((a, b) => b[0] - a[0]).map(([n, i]) => {
    const a = shop.get(i.s) ?? 0, b = kind.get(i.k) ?? 0;
    shop.set(i.s, a + 1); kind.set(i.k, b + 1);
    return [n - a * 0.05 - b * 0.045, i] as const;
  }).sort((a, b) => b[0] - a[0]).map(([, i]) => i);
}
/** Relevanz für die Bibliothek: gleiche Wertung wie „Für dich“, blendet aber nichts aus */
export function byTaste(list: Item[], s: State): Item[] {
  const p = learn(s), no = new Set(s.taste.down.map((i) => i.id));
  return spread(list.map((i) => [score(i, p) + hash(i.id) * 0.35 - (no.has(i.id) ? 9 : 0) - (fits(i, s.profile) === false ? 1.2 : 0) - (i.p > s.profile.budget ? 0.8 : 0) - (i.k === 'other' ? 0.8 : 0), i] as const));
}
/** Passende Teile in Größe und Budget, gemischt über Shops und Kategorien */
export function forYou(s: State, limit = 240): Item[] {
  const p = learn(s);
  const skip = new Set([...s.taste.down.map((i) => i.id), ...s.favs.map((f) => f.item.id)]);
  const ranked = catalog.items
    .filter((i) => !skip.has(i.id) && i.p <= s.profile.budget && genderOk(i, s.profile.gender) && fits(i, s.profile) !== false && i.k !== 'other')
    .map((i) => [score(i, p) + hash(i.id) * 0.35, i] as const).filter(([n]) => n > 0.45);
  return spread(ranked).slice(0, limit);
}
/** Nächstes Teil zum Bewerten: meist ein guter Kandidat, manchmal etwas anderes, damit die App dazulernt */
export function nextToRate(s: State, picks: Item[], last?: string): Item | undefined {
  const seen = new Set([...s.taste.up, ...s.taste.down].map((i) => i.id).concat(s.favs.map((f) => f.item.id), last ?? ''));
  const any = catalog.items.filter((i) => i.c !== 'acc' && i.p <= s.profile.budget && genderOk(i, s.profile.gender) && fits(i, s.profile) !== false);
  const pool = (Math.random() < 0.7 ? picks.slice(0, 80) : any).filter((i) => !seen.has(i.id));
  const list = pool.length ? pool : any.filter((i) => !seen.has(i.id));
  return list[Math.floor(Math.random() * list.length)];
}

/** Erprobte Gebraucht-Suchen je Stil: Markennamen finden mehr als „Y2K“ */
const HUNT: Record<string, [string, string][]> = {
  baggy: [['Homeboy Monster', 'homeboy monster jeans'], ['Southpole Baggy', 'southpole baggy jeans'], ['JNCO', 'jnco jeans'], ['Ecko Baggy', 'ecko baggy jeans']],
  china: [['Bestickte Baggy', 'baggy jeans embroidered'], ['Star Jeans', 'star baggy jeans']],
  berlin: [['Weite schwarze Hose', 'baggy hose schwarz'], ['Enges Mesh-Top', 'mesh top schwarz']],
  opium: [['Gewachste Jeans', 'waxed jeans'], ['Lederjacke', 'biker lederjacke vintage']],
  y2k: [['Ed Hardy', 'ed hardy'], ['Miss Sixty', 'miss sixty jeans'], ['Von Dutch', 'von dutch']],
  grunge: [['Streifen-Strick', 'grunge pullover gestreift'], ['Flanellhemd', 'flanellhemd oversize']],
  cyber: [['Racing-Jacke', 'racing jacke vintage'], ['Moto-Hose', 'motorrad lederhose vintage']],
  rave: [['Trackpants', 'adidas trackpants vintage'], ['Plateau', 'buffalo plateau']],
  vintage: [['Vintage Diesel', 'diesel jeans vintage'], ['Carhartt', 'carhartt double knee']],
  sport: [['Trackjacke', 'track jacket vintage'], ['Trikot', 'vintage trikot']],
  utility: [['Carpenter', 'carpenter jeans baggy'], ['Cargo', 'cargo hose baggy']],
};
export interface Hunt { name: string; q: string; pants: boolean }
export function hunts(s: State): Hunt[] {
  const p = learn(s);
  const top = STYLES.map((x) => [p.get('#' + x.id) ?? 0, x.id] as const).filter(([n]) => n > 0).sort((a, b) => b[0] - a[0]).slice(0, 5).map(([, id]) => HUNT[id] ?? []);
  const out: Hunt[] = [];
  // Muster, die du oft gut findest, als weite Hose
  const marks = Object.keys(PATTERNS).map((a) => [p.get('~' + a) ?? 0, a] as const).filter(([n]) => n >= 1).sort((a, b) => b[0] - a[0]).slice(0, 2);
  for (const [, a] of marks) out.push({ name: `${PATTERNS[a][2]} baggy`, q: `${PATTERNS[a][0]} baggy pants`, pants: true });
  for (let r = 0; r < 3; r++) for (const l of top) if (l[r]) out.push({ name: l[r][0], q: l[r][1], pants: /jeans|hose|pants|jnco|southpole|carhartt/.test(l[r][1]) });
  return out.slice(0, 8);
}
export const reasons = (i: Item) => [...i.y.slice(0, 2).map((y) => STYLES.find((s) => s.id === y)?.name ?? y), shopOf(i).name].join(', ');
