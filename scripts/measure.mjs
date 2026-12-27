// Liest Maßtabellen aus Shop-Beschreibungen und bringt alles auf Kleidungsmaße in cm, einmal rundherum.
// Hosen: [Bund, Hüfte, Oberschenkel, Saum, Länge außen] · Oberteile: [Brust, Länge] · 0 = nicht angegeben
import { normSize } from './normalize.mjs';

const LABEL = [
  ['sleeve', /sleeve|ärmel|arm\b/i], ['shoulder', /shoulder|schulter/i], ['skip', /height|weight|gewicht|größe:|min\.|recommend|empfohlen|age\b/i],
  ['hem', /leg ?-?opening|\bhem\b|saum|beinöffnung|\bcuff|fußweite|bottom width/i], ['thigh', /thigh|oberschenkel/i], ['rise', /\brise\b/i],
  ['inseam', /inseam|innenbein|inside leg/i], ['waist', /waist|\bbund|taille/i], ['hip', /\bhips?\b|buttock|hüft/i],
  ['chest', /chest|bust|brust|pit to pit|breite|\bwidth\b/i], ['length', /outseam|length|länge/i],
];
const labelOf = (t) => LABEL.find(([, re]) => re.test(t))?.[0];
const clean = (h) => h.replace(/<(style|script)[\s\S]*?<\/\1>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&quot;|&#34;|&rdquo;|&Prime;|[”″]/g, '"').replace(/&frac12;|½/g, '1/2').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const unitOf = (t) => (/\bcm\b|\(cm|zentimeter/i.test(t) ? 'cm' : /\binch(es)?\b|\bin\.|\(in\b|\d\s*"/i.test(t) || /^in$/i.test(t.trim()) ? 'in' : '');
function num(t) {
  const s = t.replace(/(\d),(\d)/g, '$1.$2');
  const cm = s.match(/(\d+(?:\.\d+)?)\s*cm/i);
  if (cm) return { v: +cm[1], u: 'cm' };
  const m = s.match(/\d+(?:\.\d+)?/g);
  if (!m) return null;
  const range = /\d"?\s*[-–]\s*\d/.test(s) && m.length >= 2;
  return { v: range ? (+m[0] + +m[1]) / 2 : +m[0], u: unitOf(s) };
}
/** Tabelle → [{ size, label, unit, value }] */
function readTable(html, cat) {
  const rows = html.split(/<\/tr>/i).map((r) => r.split(/<\/t[dh]>/i).slice(0, -1).map(clean)).filter((r) => r.some(Boolean));
  const size = (t) => normSize(t, cat)[0];
  const out = [];
  const units = rows.findIndex((r) => r.filter(Boolean).length > 2 && r.filter(Boolean).every((c) => /^(cm|in|inch)\.?$/i.test(c)));
  // Größen in der ersten Spalte
  const head = rows.findIndex((r) => r.filter((c) => labelOf(c)).length >= 2);
  if (head >= 0 && rows.slice(head + 1).some((r) => size(r[0]))) {
    let cols = rows[head].map((t) => ({ t, u: unitOf(t) }));
    if (units > head) cols = [cols[0], ...cols.slice(1).filter((c) => c.t).flatMap((c) => [{ t: c.t, u: 'cm' }, { t: '', u: '' }])];
    for (const r of rows.slice(head + 1)) {
      const z = size(r[0]);
      if (z) r.forEach((c, n) => { const n1 = n && num(c); if (n1 && cols[n]?.t) out.push({ z, t: cols[n].t, u: cols[n].u || n1.u, v: n1.v }); });
    }
    return out;
  }
  // Größen in der ersten Zeile
  const top = rows.findIndex((r) => r.slice(1).filter((c) => size(c)).length >= 2);
  if (top >= 0) for (const r of rows.slice(top + 1)) r.forEach((c, n) => { const z = n && size(rows[top][n] ?? ''), n1 = z && num(c); if (n1 && labelOf(r[0])) out.push({ z, t: r[0], u: unitOf(r[0]) || n1.u, v: n1.v }); });
  return out;
}
/** „Waist 1/2: 37(S), 39(M)“ */
function readText(html, cat) {
  const out = [];
  for (const [, t, list] of clean(html).matchAll(/([A-Za-z][A-Za-z ]{2,18}(?:1\/2)?)\s*:?\s*((?:\d+(?:[.,]\d+)?\s*(?:cm)?\s*\([^)]{1,6}\)[,;\s]*){2,})/g))
    for (const [, v, s] of list.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:cm)?\s*\(([^)]+)\)/g)) { const z = normSize(s, cat)[0]; if (z) out.push({ z, t, u: '', v: +v.replace(',', '.') }); }
  return out;
}
const RANGE = { waist: [55, 140], hip: [75, 180], thigh: [40, 120], hem: [22, 110], length: [30, 130], chest: [68, 190] };
/** Ab hier kann es nur noch rundherum gemessen sein, darunter liegend */
const ROUND = { waist: 55, hip: 70, thigh: 42, hem: 24, chest: 74 };

export function measures(html, cat) {
  const pants = cat === 'pants';
  if (!pants && !['tops', 'hoodies', 'jackets'].includes(cat)) return undefined;
  const all = String(html ?? '');
  // Zollzeichen in Größen wie 32" sagen nichts über die Maße
  const hintOf = (t) => unitOf(t.replace(/"/g, ''));
  const sets = [...all.matchAll(/<table[\s\S]*?<\/table>/gi)].map((m) => [readTable(m[0], cat), hintOf(clean(all.slice(Math.max(0, m.index - 250), m.index)).slice(-60)) || hintOf(clean(m[0]).slice(0, 60))]);
  sets.push([readText(all, cat), 'cm']);
  for (const [cells, hint] of sets) {
    const got = cells.map((c) => ({ ...c, k: labelOf(c.t) })).filter((c) => c.k && c.k !== 'skip');
    if (!got.length) continue;
    const len = got.find((c) => c.k === 'length' || c.k === 'inseam')?.v ?? 0;
    // Steht keine Einheit dabei, verrät es die Länge: 110 sind cm, 42 sind Zoll
    const guess = hint || (len ? (len < (pants ? 45 : 40) ? 'in' : 'cm') : 'cm');
    const by = {};
    for (const c of got) (by[c.z] ??= {})[c.k] ??= { v: c.v * ((c.u || guess) === 'in' ? 2.54 : 1), half: /1\/2|half|flat|halb|width|breite|pit to pit/i.test(c.t) };
    const list = Object.values(by);
    // Ist der Bund liegend angegeben, sind es die anderen Weiten auch
    const flat = list.some((m) => ['waist', 'hip', 'chest'].some((k) => m[k] && m[k].v < ROUND[k]));
    // Pro Maß für alle Größen gleich entscheiden, sonst springt es mitten in der Tabelle
    const twice = Object.fromEntries(Object.keys(ROUND).map((k) => {
      const vs = list.filter((m) => m[k]).map((m) => m[k]), lo = Math.min(...vs.map((x) => x.v)), hi = Math.max(...vs.map((x) => x.v));
      return [k, vs.length > 0 && hi * 2 <= RANGE[k][1] && (lo < ROUND[k] || ((flat || vs[0].half) && lo < ROUND[k] * 1.35))];
    }));
    const get = (m, k) => {
      let v = m[k]?.v ?? 0;
      if (k === 'length' && !v && m.inseam && m.rise) v = m.inseam.v + m.rise.v;
      if (twice[k]) v *= 2;
      return v >= RANGE[k][0] && v <= RANGE[k][1] ? Math.round(v) : 0;
    };
    const keys = pants ? ['waist', 'hip', 'thigh', 'hem', 'length'] : ['chest', 'length'];
    const out = Object.fromEntries(Object.entries(by).map(([z, m]) => [z, keys.map((k) => get(m, k))]).filter(([, a]) => a.filter(Boolean).length >= 2));
    if (Object.keys(out).length) return out;
  }
  return undefined;
}
