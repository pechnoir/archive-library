import { bySize } from './catalog';
import type { Cat, Item } from './types';

/** Maße deiner Lieblingsteile in cm, liegend einfach gemessen, so wie man sie mit dem Maßband abliest */
export const PANTS = [['Bund', 'waist'], ['Oberschenkel', 'thigh'], ['Saum', 'hem'], ['Länge außen', 'length']] as const;
export const TOPS = [['Breite unter den Armen', 'chest'], ['Länge', 'topLength']] as const;
export type Field = (typeof PANTS)[number][1] | (typeof TOPS)[number][1];
export type Body = Partial<Record<Field, number>>;

const isTop = (c: Cat) => c === 'tops' || c === 'hoodies' || c === 'jackets';
/** Katalogmaße (rundherum) auf dieselben Felder wie die eigenen (liegend) bringen */
const flat = (c: Cat, m: number[]): Body => (c === 'pants' ? { waist: m[0] / 2, thigh: m[2] / 2, hem: m[3] / 2, length: m[4] } : { chest: m[0] / 2, topLength: m[1] });
/** Wie viel cm weniger oder mehr noch gut passt; Bund und Länge zählen am meisten */
const TOL: Record<Field, [number, number, number]> = { waist: [1.5, 3, 3], thigh: [3, 6, 1], hem: [3, 5, 1.5], length: [5, 5, 1.5], chest: [4, 5, 2], topLength: [4, 5, 1.5] };
export interface Line { name: string; mine: number; its: number; diff: number; ok: boolean }
export interface Match { size: string; lines: Line[]; ok: boolean; off: number; stock: boolean }

export const hasBody = (c: Cat, b: Body) => (c === 'pants' ? PANTS : isTop(c) ? TOPS : []).some(([, k]) => b[k]);
export function compare(i: Pick<Item, 'c' | 'm' | 'z' | 'k'>, b: Body): Match[] {
  if (!i.m) return [];
  return Object.entries(i.m).map(([size, m]) => {
    const its = flat(i.c, m);
    let off = 0, weight = 0;
    const lines = (i.c === 'pants' ? PANTS : TOPS).flatMap(([name, k]) => {
      const a = b[k], x = its[k];
      // Shorts haben eine andere Länge und einen anderen Saum als deine lange Hose
      if (!a || !x || (i.k === 'shorts' && (k === 'length' || k === 'hem'))) return [];
      const diff = Math.round((x - a) * 2) / 2, [less, more, w] = TOL[k];
      off += w * Math.abs(diff) / (diff < 0 ? less : more); weight += w;
      return [{ name, mine: a, its: Math.round(x * 2) / 2, diff, ok: diff >= -less && diff <= more }];
    });
    return { size, lines, ok: lines.length > 0 && lines.every((l) => l.ok), off: weight ? off / weight : 99, stock: i.z.includes(size) };
  }).filter((m) => m.lines.length).sort((x, y) => x.off - y.off || bySize(x.size, y.size));
}
/** Für den Filter: eine lieferbare Größe, die nah an deinem Lieblingsteil liegt */
export function like(i: Item, b: Body): Match | undefined {
  // Nur eine Zahl zum Vergleichen reicht nicht für „passt“
  return compare(i, b).find((m) => m.ok && m.stock && m.lines.length >= 2);
}
