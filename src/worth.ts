import type { Cat, Own } from './types';
import { styleTags } from '../scripts/normalize.mjs';

/** Was für den Vergleich reicht: Katalogteil, Fund oder etwas aus dem Schrank */
export interface Thing { id: string; name: string; c: Cat; colors: string[]; styles: string[]; price: number; k?: string }
export const thingOf = (o: Own): Thing => ({ id: o.id, name: o.name, c: o.c, colors: o.color ? [o.color] : [], styles: styleTags(o.name, []) as string[], price: o.price });

const CALM = new Set(['black', 'white', 'grey']);
const PAIRS = new Set(['blue+brown', 'blue+red', 'blue+pink', 'blue+green', 'blue+yellow', 'blue+purple', 'brown+green', 'brown+yellow', 'brown+red', 'pink+red', 'green+purple', 'pink+purple']);
const DARK = new Set(['opium', 'grunge', 'berlin', 'cyber', 'rave']);
const BRIGHT = new Set(['y2k', 'sport', 'china', 'vintage']);
/** 0 bis 1: Farbe zuerst, dann ob die Stile zusammenlaufen */
function together(a: Thing, b: Thing): number {
  const x = a.colors[0], y = b.colors[0];
  let n = !x || !y ? 0.6 : CALM.has(x) || CALM.has(y) ? 0.75 : x === y ? 0.65 : PAIRS.has([x, y].sort().join('+')) ? 0.55 : 0.2;
  if (a.styles.length && b.styles.length) {
    if (a.styles.some((s) => b.styles.includes(s))) n += 0.2;
    else if ((a.styles.every((s) => DARK.has(s)) && b.styles.every((s) => BRIGHT.has(s))) || (b.styles.every((s) => DARK.has(s)) && a.styles.every((s) => BRIGHT.has(s)))) n -= 0.25;
  }
  return n;
}
const BOTTOM: Cat[] = ['pants', 'skirts'], UPPER: Cat[] = ['tops', 'hoodies'];
const slot = (c: Cat) => (BOTTOM.includes(c) ? 'bottom' : UPPER.includes(c) ? 'upper' : c);
const root = (s: string) => new Set((s.toLowerCase().match(/[a-zäöüß]{4,}/g) ?? []).filter((w) => !/^(black|white|grey|blue|brown|green|pink|purple|yellow|schwarz|with|vintage|hose|hosen|jacke|size)$/.test(w)).map((w) => w.replace(/s$/, '')));

export interface Worth { with: Own[]; rest: number; twins: Own[]; fits: number; /** Wie eng die passenden Teile zusammenpassen, 0 bis 1 */ close: number; verdict: 'yes' | 'maybe' | 'no'; text: string }
export function worth(t: Thing, closet: Own[]): Worth {
  const mine = closet.filter((o) => !o.wish && o.id !== t.id && o.id !== 'own~' + t.id);
  const others = mine.filter((o) => slot(o.c) !== slot(t.c));
  const scored = others.map((o) => [together(t, thingOf(o)), o] as const).filter(([n]) => n >= 0.5).sort((a, b) => b[0] - a[0]);
  const good = scored.map(([, o]) => o);
  const words = root(t.name);
  const twins = mine.filter((o) => o.c === t.c && (t.colors[0] && o.color === t.colors[0] || [...root(o.name)].filter((w) => words.has(w)).length >= 2));
  // Grund-Fit = Unterteil + Oberteil. Das neue Teil muss mit beiden gehen, und die beiden miteinander.
  const bottoms = good.filter((o) => slot(o.c) === 'bottom'), uppers = good.filter((o) => slot(o.c) === 'upper');
  const fits = slot(t.c) === 'bottom' ? uppers.length : slot(t.c) === 'upper' ? bottoms.length
    : bottoms.reduce((n, b) => n + uppers.filter((u) => together(thingOf(b), thingOf(u)) >= 0.5).length, 0);
  const share = others.length ? good.length / others.length : 0;
  const verdict = fits >= 3 && share >= 0.5 && twins.length < 2 ? 'yes' : fits === 0 || twins.length >= 3 || share < 0.25 ? 'no' : 'maybe';
  const text = verdict === 'yes' ? 'Das wirst du viel tragen.'
    : twins.length >= 2 ? `Davon hast du schon ${twins.length} ähnliche.`
    : fits === 0 ? (slot(t.c) === 'bottom' ? 'Dir fehlt noch ein Oberteil dazu.' : slot(t.c) === 'upper' ? 'Dir fehlt noch eine Hose dazu.' : 'Dazu fehlen dir noch passende Basics.')
    : 'Geht, aber mit wenigen deiner Teile.';
  const close = scored.length ? scored.reduce((s, [n]) => s + n, 0) / scored.length : 0;
  return { close, with: good, rest: others.length, twins, fits, verdict, text };
}
