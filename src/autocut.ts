import { loadImage } from './cutout';
import type { Cat } from './types';

const N = 320;
let worker: Worker | null = null;
let seq = 0;
const waiting = new Map<number, { ok: (m: Float32Array) => void; fail: (e: Error) => void }>();
function segment(input: Float32Array): Promise<Float32Array> {
  if (!worker) {
    worker = new Worker(new URL('./cut.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); if (data.mask) w?.ok(data.mask); else w?.fail(new Error(data.error)); };
    worker.onerror = () => { waiting.forEach((w) => w.fail(new Error('worker'))); waiting.clear(); worker?.terminate(); worker = null; };
  }
  return new Promise((ok, fail) => { const id = ++seq; waiting.set(id, { ok, fail }); worker!.postMessage({ id, input, model: new URL('models/u2netp.onnx', document.baseURI).href }, [input.buffer]); });
}
const canvas = (w: number, h: number) => {
  const cv = Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
  return [cv, cv.getContext('2d', { willReadFrequently: true })!] as const;
};
interface Area { x: number; y: number; w: number; h: number }

async function maskOf(src: HTMLCanvasElement, a: Area): Promise<Float32Array> {
  const [, cx] = canvas(N, N);
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, N, N);
  cx.imageSmoothingQuality = 'high';
  cx.drawImage(src, a.x, a.y, a.w, a.h, 0, 0, N, N);
  const d = cx.getImageData(0, 0, N, N).data;
  let top = 1;
  for (let i = 0; i < d.length; i++) if (i % 4 !== 3 && d[i] > top) top = d[i];
  const inp = new Float32Array(3 * N * N), mean = [0.485, 0.456, 0.406], std = [0.229, 0.224, 0.225];
  for (let p = 0; p < N * N; p++) for (let c = 0; c < 3; c++) inp[c * N * N + p] = (d[p * 4 + c] / top - mean[c]) / std[c];
  const m = await segment(inp);
  let lo = Infinity, hi = -Infinity;
  for (const v of m) { if (v < lo) lo = v; if (v > hi) hi = v; }
  // Ohne deutliches Motiv nicht künstlich aufdrehen
  if (hi < 0.4) return m.fill(0);
  return m.map((v) => (v - lo) / (hi - lo));
}
/** Kleine Inseln (Staub, Bügelreste, Teppichmuster) weg, große Stücke wie ein Paar Schuhe bleiben */
function keepBig(m: Float32Array) {
  const id = new Int32Array(N * N), sizes = [0];
  for (let s = 0; s < N * N; s++) {
    if (id[s] || m[s] < 0.4) continue;
    const n = sizes.length; let size = 0; const st = [s]; id[s] = n;
    while (st.length) { const p = st.pop()!, x = p % N; size++; for (const q of [x ? p - 1 : -1, x < N - 1 ? p + 1 : -1, p - N, p + N]) if (q >= 0 && q < N * N && !id[q] && m[q] >= 0.4) { id[q] = n; st.push(q); } }
    sizes.push(size);
  }
  const max = Math.max(...sizes);
  for (let p = 0; p < N * N; p++) if (m[p] >= 0.4 && sizes[id[p]] < max * 0.12) m[p] = 0;
  return m;
}
function bounds(w: number, h: number, at: (i: number) => number) {
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let p = 0; p < w * h; p++) if (at(p) > 0.5) { const x = p % w, y = (p / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
export interface CutResult { img: string; ok: boolean; box: [number, number, number, number]; ratio: number; color: string; kind: Cat }
const encode = (cv: HTMLCanvasElement) => cv.toDataURL('image/webp', 0.9); // Safari liefert hier PNG, auch transparent

/** Schneidet durchsichtige Ränder ab und merkt sich die Lage im Originalfoto */
export function trim(cv: HTMLCanvasElement): Omit<CutResult, 'ok'> | null {
  const { width: w, height: h } = cv, d = cv.getContext('2d')!.getImageData(0, 0, w, h).data;
  const b = bounds(w, h, (p) => (d[p * 4 + 3] > 20 ? 1 : 0));
  if (!b || b.w < 8 || b.h < 8) return null;
  const [out, cx] = canvas(b.w, b.h);
  cx.drawImage(cv, -b.x, -b.y);
  return { img: encode(out), box: [b.x / w, b.y / h, b.w / w, b.h / h], ratio: b.w / b.h, color: colorOf(d), kind: kindOf(d, w, b) };
}
/** Grobe Kategorie aus dem Umriss: Lücke unten in der Mitte = Hosenbeine, quer = Schuhe */
function kindOf(d: Uint8ClampedArray, w: number, b: Area): Cat {
  const fill = (x0: number, x1: number, y0: number, y1: number) => {
    let n = 0, all = 0;
    for (let y = Math.floor(b.y + b.h * y0); y < b.y + b.h * y1; y += 3) for (let x = Math.floor(b.x + b.w * x0); x < b.x + b.w * x1; x += 3) { all++; if (d[(y * w + x) * 4 + 3] > 128) n++; }
    return n / Math.max(1, all);
  };
  if (b.w / b.h > 1.45) return 'shoes';
  const gap = fill(0.46, 0.54, 0.7, 0.95) < 0.5 && fill(0, 0.46, 0.7, 0.95) > 0.35 && fill(0.54, 1, 0.7, 0.95) > 0.35;
  return (gap && fill(0.35, 0.65, 0.05, 0.25) > 0.8) || b.w / b.h < 0.5 ? 'pants' : 'tops';
}
const TONES: Record<string, [number, number, number]> = { black: [28, 28, 30], grey: [130, 133, 138], white: [232, 230, 224], blue: [62, 92, 140], brown: [120, 88, 62], green: [88, 104, 64], red: [165, 30, 42], pink: [228, 140, 176], purple: [114, 84, 154], yellow: [216, 164, 50] };
function colorOf(d: Uint8ClampedArray) {
  const votes: Record<string, number> = {};
  for (let i = 0; i < d.length; i += 4 * 37) {
    if (d[i + 3] < 200) continue;
    let best = '', dist = Infinity;
    const tint = Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
    for (const [n, t] of Object.entries(TONES)) {
      if ((tint > 26) === ['black', 'grey', 'white'].includes(n)) continue;
      // Helligkeit zählt weniger als Farbton, sonst wird jede Falte schwarz
      const l = (d[i] + d[i + 1] + d[i + 2] - t[0] - t[1] - t[2]) / 3;
      const q = (d[i] - t[0] - l) ** 2 + (d[i + 1] - t[1] - l) ** 2 + (d[i + 2] - t[2] - l) ** 2 + 0.35 * l * l;
      if (q < dist) { dist = q; best = n; }
    }
    votes[best] = (votes[best] ?? 0) + 1;
  }
  return Object.entries(votes).sort((a, b) => b[1] - a[1])[0]?.[0] ?? '';
}

let queue: Promise<unknown> = Promise.resolve();
/** Stellt das Kleidungsstück frei. ok = false: nichts Eindeutiges gefunden, img ist dann das Original. */
export function autocut(src: string): Promise<CutResult> {
  const job = queue.then(() => cut(src));
  queue = job.catch(() => 0);
  return job;
}
async function cut(src: string): Promise<CutResult> {
  const el = await loadImage(src);
  const k = Math.min(1, 900 / Math.max(el.naturalWidth, el.naturalHeight));
  const [cv, cx] = canvas(el.naturalWidth * k, el.naturalHeight * k);
  const w = cv.width, h = cv.height;
  cx.drawImage(el, 0, 0, w, h);
  const plain: CutResult = { img: src, ok: false, box: [0, 0, 1, 1], ratio: w / h, color: '', kind: 'tops' };
  const data = cx.getImageData(0, 0, w, h), d = data.data;
  let clear = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 10) clear++;
  if (clear > w * h * 0.03) { const t = trim(cv); return t ? { ...t, ok: true } : plain; } // schon freigestellt

  // Erst grob finden, dann nah ran: doppelt so feine Kanten
  let area: Area = { x: 0, y: 0, w, h };
  let m = keepBig(await maskOf(cv, area));
  const b = bounds(N, N, (p) => m[p]);
  if (!b) return plain;
  const mx = b.w * 0.07 + 4, my = b.h * 0.07 + 4;
  const x0 = Math.max(0, b.x - mx), y0 = Math.max(0, b.y - my), x1 = Math.min(N, b.x + b.w + mx), y1 = Math.min(N, b.y + b.h + my);
  if ((x1 - x0) * (y1 - y0) < N * N * 0.82) {
    const near = { x: (x0 / N) * w, y: (y0 / N) * h, w: ((x1 - x0) / N) * w, h: ((y1 - y0) / N) * h };
    const fine = keepBig(await maskOf(cv, near));
    const sum = (a: Float32Array) => a.reduce((s, v) => s + (v > 0.5 ? 1 : 0), 0);
    // Nur übernehmen, wenn aus der Nähe nicht plötzlich die Hälfte fehlt
    if (sum(fine) * ((near.w * near.h) / (w * h)) > sum(m) * 0.75) { m = fine; area = near; }
  }
  let sure = 0, vague = 0;
  for (const v of m) { if (v > 0.85) sure++; else if (v > 0.15) vague++; }
  const share = (sure / (N * N)) * ((area.w * area.h) / (w * h));
  if (share < 0.02 || vague > sure * 0.6) return plain;

  const [mc, mx2] = canvas(N, N);
  const md = mx2.createImageData(N, N);
  for (let p = 0; p < N * N; p++) { const t = Math.min(1, Math.max(0, (m[p] - 0.45) / 0.4)); md.data[p * 4 + 3] = t * t * (3 - 2 * t) * 255; }
  mx2.putImageData(md, 0, 0);
  cx.globalCompositeOperation = 'destination-in';
  cx.imageSmoothingQuality = 'high';
  cx.drawImage(mc, area.x, area.y, area.w, area.h);
  cx.globalCompositeOperation = 'source-over';
  const t = trim(cv);
  return t ? { ...t, ok: true } : plain;
}
