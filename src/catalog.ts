import type { Cat, Catalog, Item, Profile, Shop } from './types';
import { normSize } from '../scripts/normalize.mjs';
import { PATTERNS, query } from '../scripts/query.mjs';
import { like } from './measures';

export { PATTERNS };

export const CATS: { id: Cat; name: string; subs: [string, string][] }[] = [
  { id: 'pants', name: 'Hosen', subs: [['jeans', 'Jeans'], ['cargo', 'Cargos'], ['trousers', 'Stoffhosen'], ['jogger', 'Jogger'], ['shorts', 'Shorts & Jorts']] },
  { id: 'jackets', name: 'Jacken', subs: [] },
  { id: 'hoodies', name: 'Hoodies & Strick', subs: [['hoodies', 'Hoodies'], ['sweats', 'Sweater'], ['knit', 'Strick']] },
  { id: 'tops', name: 'Tops', subs: [['tees', 'T-Shirts'], ['longsleeves', 'Longsleeves'], ['jerseys', 'Jerseys'], ['shirts', 'Hemden'], ['crop', 'Crop & Corset']] },
  { id: 'skirts', name: 'Röcke & Kleider', subs: [['skirts', 'Röcke'], ['dresses', 'Kleider']] },
  { id: 'shoes', name: 'Schuhe', subs: [] },
  { id: 'acc', name: 'Accessoires', subs: [['head', 'Caps & Beanies'], ['belts', 'Gürtel'], ['bags', 'Taschen'], ['jewelry', 'Schmuck'], ['eyewear', 'Brillen'], ['other', 'Socken, Schals & Co.']] },
];
export const catName = (c: Cat) => CATS.find((x) => x.id === c)!.name;

export const STYLES: { id: string; name: string; text: string; terms: string }[] = [
  { id: 'baggy', name: 'Baggy', terms: 'super baggy jeans', text: 'So weit, dass der Saum über den Schuh fällt. Kommt aus Skate und Hip-Hop der späten 90er, Marken wie JNCO und Southpole haben es groß gemacht. Achte auf niedrigen Bund und Beinweite, nicht nur auf eine größere Größe.' },
  { id: 'china', name: 'China Y2K', terms: 'y2k chinese streetwear', text: 'Labels aus Shenzhen, Guangzhou und Hongkong mischen Y2K mit Waschungen, Stickereien, Schnallen und doppeltem Bund. Oft aufwendiger gemacht als westliche Marken im selben Preisbereich, dafür kommt Einfuhr dazu.' },
  { id: 'berlin', name: 'Berlin', terms: 'berlin streetwear', text: 'Prohibited, NiZED und Namilia sitzen hier. Der Look auf der Straße: weite Hose, enges oder kurzes Oberteil, viel Schwarz, dazu ein Secondhand-Teil, das niemand sonst hat.' },
  { id: 'opium', name: 'Opium & Archive', terms: 'archive waxed jeans', text: 'Dunkel, gewachst, zerstört, asymmetrisch. Angelehnt an Designer-Archive der 2000er, aber mit Teilen, die du dir leisten kannst. Funktioniert am besten mit einer starken Silhouette und wenig Farbe.' },
  { id: 'y2k', name: 'Y2K', terms: 'y2k', text: 'Strass, Flügel, Trucker Caps, Flares und tiefer Bund. Originale von Ed Hardy, Von Dutch oder Miss Sixty gibt es gebraucht oft günstiger als neue Kopien.' },
  { id: 'grunge', name: 'Grunge', terms: 'grunge y2k', text: 'Streifen, Karos, Risse, Mesh. Lagen machen den Look: Longsleeve unter T-Shirt, Hemd offen drüber, Jeans mit Waschung.' },
  { id: 'cyber', name: 'Cyber & Moto', terms: 'racing jacket y2k', text: 'Metallic, Paneele, Racing-Grafiken und Mesh. Ein Teil reicht, der Rest bleibt ruhig.' },
  { id: 'rave', name: 'Rave', terms: 'rave y2k', text: 'Clubtauglich heißt: leicht, viele Taschen, nichts, worum es dir leid wäre. Mesh, Tanktops, Trackpants und Schuhe, in denen du bis morgens stehst.' },
  { id: 'vintage', name: 'Second Hand', terms: 'vintage y2k', text: 'Einzelstücke von Thrifted, Rokit und Messina Hembry: Diesel, Carhartt, Fila, alte Trikots. Größen stehen im Titel, weg ist weg.' },
  { id: 'sport', name: 'Track & Trikot', terms: 'vintage track jacket', text: 'Trainingsjacken, Trikots, Nylon. Gebraucht fast immer die beste Wahl, weil das Material ewig hält.' },
  { id: 'utility', name: 'Utility', terms: 'carpenter pants', text: 'Cargos, Carpenter, Camo. Robuste Basis, die mit jedem Oberteil geht.' },
];
export const styleName = (id: string) => STYLES.find((s) => s.id === id)?.name ?? id;
export const COLORS: Record<string, [string, string]> = {
  black: ['Schwarz', '#141414'], grey: ['Grau', '#8d9299'], white: ['Hell', '#f3f1ea'], blue: ['Blau', '#3e5f8f'], brown: ['Braun', '#7b5a3c'],
  green: ['Grün', '#59683f'], red: ['Rot', '#a51d2a'], pink: ['Pink', '#e58bb0'], purple: ['Lila', '#74569c'], yellow: ['Gelb', '#dba21f'],
};

export let catalog: Catalog = { updated: '', shops: [], items: [] };
export let byId = new Map<string, Item>();
const shops = new Map<string, Shop>();
export async function loadCatalog() {
  const r = await fetch('./data/catalog.json');
  if (!r.ok) throw new Error(String(r.status));
  catalog = await r.json();
  byId = new Map(catalog.items.map((i) => [i.id, i]));
  catalog.shops.forEach((s) => shops.set(s.id, s));
}
export const shopOf = (i: Item): Shop => shops.get(i.s) ?? { id: i.s, name: i.s, host: '', city: '', zone: 'eu' };
export const brandOf = (i: Item) => i.b ?? shopOf(i).name;
const handle = (i: Item) => i.id.slice(i.s.length + 1);
export const linkOf = (i: Item) => `https://${shopOf(i).host}/products/${encodeURIComponent(handle(i))}`;
export const img = (path: string, width: number) => (/^(https?|data|blob):/.test(path) ? path : `https://cdn.shopify.com/s/files/${path}?width=${width}`);
const fmt = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
export const eur = (n: number) => fmt.format(n);
export const sizeLabel = (z: string) => (z === 'OS' ? 'One Size' : z.startsWith('EU') ? z.slice(2) : z);

const ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'];
export const bySize = (a: string, b: string) => {
  const n = (z: string) => (ORDER.includes(z) ? ORDER.indexOf(z) : parseInt(z.replace(/\D/g, '')) + 100 || 999);
  return n(a) - n(b);
};

// ── Größe ──────────────────────────────────────────────
export function mySizes(c: Cat, p: Profile): string[] {
  if (c === 'shoes') return p.shoes.map((x) => 'EU' + x);
  if (c === 'pants' || c === 'skirts') return [...p.waist.map((x) => 'W' + x), ...(p.bottoms.length ? p.bottoms : p.alpha)];
  return p.alpha;
}
export const hasSizes = (p: Profile) => p.alpha.length + p.bottoms.length + p.waist.length + p.shoes.length > 0;
/** true = passt und ist lieferbar · null = Größe im Profil oder beim Teil unbekannt */
export function fits(i: Item, p: Profile): boolean | null {
  if (i.z.includes('OS')) return true;
  const mine = mySizes(i.c, p);
  if (!mine.length || (!i.z.length && !i.x?.length)) return null;
  const all = [...i.z, ...(i.x ?? [])];
  // Hose nur in S/M/L, im Profil aber nur Bundweite (oder umgekehrt) → nicht raten
  const kind = (z: string) => (/^W\d/.test(z) ? 'w' : 'a');
  if (i.c === 'pants' && !all.some((z) => mine.some((m) => kind(m) === kind(z)))) return null;
  return i.z.some((z) => mine.includes(z));
}
export const genderOk = (i: Item, g: Profile['gender']) => g === 'all' || i.g === 'u' || i.g === g;

// ── Suche & Filter ─────────────────────────────────────
export type Sort = 'mix' | 'rel' | 'new' | 'cheap' | 'exp' | 'sale' | 'wide';
export interface Filters { q: string; mega: boolean; patterns: string[]; style: string; cat: Cat | ''; sub: string; max: number; mine: boolean; like: boolean; eu: boolean; used: boolean; sale: boolean; shops: string[]; colors: string[]; sort: Sort }
export const NO_FILTER: Filters = { q: '', mega: false, patterns: [], style: '', cat: '', sub: '', max: 0, mine: false, like: false, eu: false, used: false, sale: false, shops: [], colors: [], sort: 'mix' };

const DE_EN: Record<string, string> = { hose: 'pants', hosen: 'pants', jacke: 'jacket', jacken: 'jacket', schuhe: 'shoes', stiefel: 'boots', gürtel: 'belt', rock: 'skirt', kleid: 'dress', hemd: 'shirt', pullover: 'sweater', mütze: 'beanie', tasche: 'bag', kette: 'chain', leder: 'leather', kariert: 'plaid', karo: 'plaid', karierte: 'plaid', gestreift: 'stripe', streifen: 'stripe', tarn: 'camo', camouflage: 'camo', totenkopf: 'skull', flammen: 'flame', cord: 'corduroy', strass: 'rhinestone', nieten: 'studded', schwarz: 'black', weiß: 'white', blau: 'blue', grau: 'grey', rot: 'red', grün: 'green', braun: 'brown', weit: 'wide', weite: 'wide', stern: 'star', trikot: 'jersey', kapuzenpullover: 'hoodie', trainingsjacke: 'track jacket' };
const hay = new Map<string, string>();
const haystack = (i: Item) => {
  let h = hay.get(i.id);
  if (!h) {
    h = `${i.t} ${brandOf(i)} ${shopOf(i).name} ${shopOf(i).city} ${i.y.join(' ')} ${i.f.join(' ')} ${(i.a ?? []).join(' ')} ${i.v ? 'mega super baggy' : ''} ${i.k} ${i.c}`.toLowerCase();
    hay.set(i.id, h);
  }
  return h;
};
const seed = Math.floor(Date.now() / 864e5);
export const hash = (s: string) => { let h = seed; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h ^ (h >>> 15)) >>> 0) / 2 ** 32; };
let mix: Map<string, number> | null = null;
/** Tagesmischung: Shops abwechselnd, Kernstile (baggy, China, Opium) und Hosen zuerst */
function mixRank() {
  if (mix) return mix;
  mix = new Map();
  const per = new Map<string, Item[]>();
  for (const i of catalog.items) per.set(i.s, [...(per.get(i.s) ?? []), i]);
  for (const [sid, list] of per) {
    const taste = (i: Item) => hash(i.id) - (i.y.includes('baggy') ? 0.5 : 0) - (i.v ? 0.3 : 0) - (i.y.includes('china') || i.y.includes('opium') ? 0.25 : 0) - (i.c === 'pants' ? 0.25 : 0) + (i.c === 'acc' ? 0.4 : 0) + (i.p > 90 ? 0.2 : 0);
    const core = list.some((i) => i.y.includes('china')) ? 0.55 : 1;
    list.map((i) => [taste(i), i] as const).sort((a, b) => a[0] - b[0]).forEach(([, i], n) => mix!.set(i.id, (n + hash(sid + n)) * core));
  }
  return mix;
}
/** Saum und Oberschenkel in Größe M (oder der nächsten bekannten), rundherum in cm */
export function legs(i: Item): { size: string; thigh: number; hem: number } | null {
  const size = i.c === 'pants' && i.k !== 'shorts' && i.m && ['M', 'W32', 'L', 'W31', 'W33', 'W34', 'S'].find((z) => i.m![z]?.[3] || i.m![z]?.[2]);
  if (!size) return null;
  const [, hip, thigh, hem] = i.m![size];
  return { size, thigh: hip && thigh > hip * 0.74 ? 0 : thigh, hem: hem > 90 ? 0 : hem };
}
const FLARE = /flare|boot ?cut/i;
/** Zum Sortieren nach Weite: gemessen vor behauptet, eine Schlaghose zählt nicht als weit */
const girth = (i: Item) => { const l = legs(i); return l?.hem && !FLARE.test(i.t) ? l.hem + (i.v ? 100 : 0) : i.v ? 100 : 0; };
export function search(f: Filters, p: Profile, rank?: (list: Item[]) => Item[]): Item[] {
  const terms = f.q.toLowerCase().split(/\s+/).filter(Boolean).map((t) => [t, DE_EN[t]].filter(Boolean) as string[]);
  const out = catalog.items.filter((i) =>
    (!f.cat || i.c === f.cat) && (!f.sub || i.k === f.sub) && (!f.style || i.y.includes(f.style)) &&
    (!f.mega || !!i.v) && (!f.patterns.length || !!i.a?.some((x) => f.patterns.includes(x))) &&
    (!f.max || i.p <= f.max) && genderOk(i, p.gender) && (!f.mine || fits(i, p) === true) && (!f.like || !!like(i, p.body ?? {})) &&
    (!f.eu || shopOf(i).zone === 'eu') && (!f.used || !!shopOf(i).used) && (!f.sale || !!i.w) &&
    (!f.shops.length || f.shops.includes(i.s)) && (!f.colors.length || i.f.some((c) => f.colors.includes(c))) &&
    terms.every((alts) => alts.some((t) => haystack(i).includes(t))));
  if (f.sort === 'rel' && rank) return rank(out);
  const m = mixRank();
  const off = (i: Item) => (i.w ? 1 - i.p / i.w : 0);
  const cmp: Record<Exclude<Sort, 'rel'>, (a: Item, b: Item) => number> = {
    mix: (a, b) => m.get(a.id)! - m.get(b.id)!, new: (a, b) => (a.n < b.n ? 1 : a.n > b.n ? -1 : 0),
    cheap: (a, b) => a.p - b.p, exp: (a, b) => b.p - a.p, sale: (a, b) => off(b) - off(a), wide: (a, b) => girth(b) - girth(a) || m.get(a.id)! - m.get(b.id)!,
  };
  return out.sort(cmp[f.sort === 'rel' ? 'mix' : f.sort]);
}

// ── Günstigere Alternativen ────────────────────────────
const STOP = new Set('the and with in of for a x v2 archive vintage mens womens unisex size cotton'.split(' '));
export const words = (i: Pick<Item, 't'>) => [...new Set(i.t.toLowerCase().match(/[a-zäöüß0-9]{3,}/g) ?? [])].filter((w) => !STOP.has(w)).map((w) => w.replace(/s$/, ''));
let idf: Map<string, number> | null = null;
export function weights() {
  if (idf) return idf;
  const n = new Map<string, number>();
  for (const i of catalog.items) for (const w of [...words(i), ...i.y.map((y) => '#' + y)]) n.set(w, (n.get(w) ?? 0) + 1);
  idf = new Map([...n].map(([w, c]) => [w, c < 3 ? 0 : Math.log(catalog.items.length / c)]));
  return idf;
}
function similar(a: Item, b: Item) {
  const W = weights();
  const bw = new Set(words(b));
  let score = 0;
  for (const w of words(a)) if (bw.has(w)) score += W.get(w) ?? 0;
  for (const y of a.y) if (b.y.includes(y)) score += (W.get('#' + y) ?? 0) * 1.2;
  if (a.f.length && b.f.length) score += a.f[0] === b.f[0] || a.f.some((f) => b.f.includes(f)) ? 2 : -1.5;
  if (a.k === b.k) score += 3;
  // Ein kariertes Teil ersetzt man durch ein kariertes, nicht durch ein schlichtes
  for (const p of a.a ?? []) score += b.a?.includes(p) ? 6 : -1;
  if (a.v) score += b.v ? 4 : -1;
  return score;
}
export function alternatives(item: Item, p: Profile, limit = 12): Item[] {
  const wanted = item.g === 'u' ? p.gender : item.g;
  const count = new Map<string, number>();
  return catalog.items
    .filter((i) => i.c === item.c && (i.c !== 'pants' && i.c !== 'acc' && i.c !== 'skirts' || i.k === item.k || (i.c === 'pants' && i.k !== 'shorts' && item.k !== 'shorts')) && i.id !== item.id && i.p <= item.p * 0.88 && genderOk(i, wanted))
    .map((i) => [similar(item, i) + (1 - i.p / item.p) * 1.5 + (fits(i, p) === true ? 1.5 : fits(i, p) === false ? -3 : 0), i] as const)
    .sort((a, b) => b[0] - a[0])
    .filter(([, i]) => { const n = count.get(i.s) ?? 0; count.set(i.s, n + 1); return n < 3; })
    .slice(0, limit).map(([, i]) => i);
}
/** Suchlinks zu Gebraucht-Plattformen, neueste zuerst, wo es geht */
export function markets(q: string, max: number, de = q): { name: string; url: string }[] {
  const e = encodeURIComponent(q), d = encodeURIComponent(de);
  return [
    { name: 'Vinted', url: `https://www.vinted.de/catalog?search_text=${e}&price_to=${max}&currency=EUR&order=newest_first` },
    { name: 'Kleinanzeigen', url: `https://www.kleinanzeigen.de/s-preis::${max}/${d.replace(/%20/g, '-')}/k0` },
    { name: 'Sellpy', url: `https://www.sellpy.de/search?query=${d}` },
    { name: 'eBay', url: `https://www.ebay.de/sch/i.html?_nkw=${e}&_udhi=${max}&_sop=10` },
  ];
}
/** Suchworte mit Muster, Schnitt und Art: Englisch für Vinted, eBay, Depop und Grailed, Deutsch für Kleinanzeigen und Sellpy */
export function wordsFor(i: Item) {
  const W = weights();
  return query(i, words(i).filter((w) => (W.get(w) ?? 0) > 1.5).sort((a, b) => W.get(a)! - W.get(b)!));
}
export function secondHand(i: Item, q = wordsFor(i)): { name: string; url: string }[] {
  const max = Math.max(5, Math.floor(i.p * 0.8));
  return [
    ...markets(q.en, max, q.de),
    { name: 'Depop', url: `https://www.depop.com/search/?q=${encodeURIComponent(q.en)}` },
    { name: 'Grailed', url: `https://www.grailed.com/shop?query=${encodeURIComponent(q.en)}` },
    { name: 'Bildersuche', url: `https://lens.google.com/uploadbyurl?url=${encodeURIComponent(img(i.i[0], 800))}` },
  ];
}
const NEED: Cat[] = ['pants', 'tops', 'jackets', 'shoes', 'acc', 'hoodies'];
/** Was zum Teil passt: andere Kategorien, gemeinsame Stile, im Budget */
export function matching(item: Item, p: Profile, n = 8): Item[] {
  const pick = (c: Cat, k: number) => catalog.items
    .filter((i) => i.c === c && genderOk(i, item.g === 'u' ? p.gender : item.g) && i.p <= p.budget && fits(i, p) !== false && !(c === 'acc' && i.k === 'other'))
    .map((i) => [i.y.filter((y) => item.y.includes(y)).length + hash(item.id + i.id) * 1.6, i] as const)
    .sort((a, b) => b[0] - a[0]).slice(0, k).map(([, i]) => i);
  const cats = NEED.filter((c) => c !== item.c && !(item.c === 'skirts' && c === 'pants'));
  const lists = cats.map((c) => pick(c, 2));
  return [0, 1].flatMap((r) => lists.map((l) => l[r])).filter(Boolean).slice(0, n);
}

// ── Live-Abgleich direkt beim Shop (Shopify erlaubt CORS auf /products/*.js) ──
export interface Live { sizes: { z: string; ok: boolean }[]; available: boolean; images: string[]; text: string }
export async function live(i: Item): Promise<Live | 'gone'> {
  const r = await fetch(`${linkOf(i)}.js`, { signal: AbortSignal.timeout(9000) });
  if (r.status === 404) return 'gone';
  if (!r.ok) throw new Error(String(r.status));
  const d = await r.json();
  const at = (d.options as { name: string }[]).findIndex((o) => /size|größe|groesse|taille|waist|尺寸/i.test(o.name));
  const seen = new Map<string, boolean>();
  if (at >= 0) for (const v of d.variants) {
    const shoes = ['koi', 'lamoda'].includes(i.s) ? 'ukw' : undefined;
    for (const z of normSize(v.options[at], i.c, shoes, i.g) as string[]) seen.set(z, (seen.get(z) ?? false) || v.available);
  }
  const doc = new DOMParser().parseFromString(d.description ?? '', 'text/html');
  doc.querySelectorAll('style,script,table').forEach((e) => e.remove());
  doc.querySelectorAll('p,li,br,div,h1,h2,h3,h4').forEach((e) => e.append('\n'));
  return {
    sizes: [...seen].map(([z, ok]) => ({ z, ok })).sort((a, b) => bySize(a.z, b.z)),
    available: d.available,
    images: (d.images as string[]).map((u) => (u.startsWith('//') ? 'https:' + u : u)),
    text: (doc.body.textContent ?? '').replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim(),
  };
}
