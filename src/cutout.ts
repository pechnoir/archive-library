// Freistellen im Browser: einfarbigen Hintergrund vom Rand her fluten, dann zuschneiden.
const load = (src: string) => new Promise<HTMLImageElement>((ok, fail) => {
  const el = new Image();
  if (!src.startsWith('data:')) el.crossOrigin = 'anonymous';
  el.onload = () => ok(el); el.onerror = () => fail(new Error('img'));
  el.src = src;
});
export interface Cut { url: string; ratio: number; clean: boolean; skin: number }
const cache = new Map<string, Promise<Cut>>();
export function cutout(src: string): Promise<Cut> {
  let hit = cache.get(src);
  if (!hit) { hit = run(src); hit.catch(() => cache.delete(src)); cache.set(src, hit); }
  return hit;
}
async function run(src: string): Promise<Cut> {
  const el = await load(src);
  const k = Math.min(1, 640 / Math.max(el.naturalWidth, el.naturalHeight));
  const w = Math.round(el.naturalWidth * k), h = Math.round(el.naturalHeight * k);
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const cx = cv.getContext('2d', { willReadFrequently: true })!;
  cx.drawImage(el, 0, 0, w, h);
  const data = cx.getImageData(0, 0, w, h);
  const d = data.data;
  const plain = { url: src, ratio: w / h, clean: false, skin: 1 };

  const border: number[] = [];
  for (let x = 0; x < w; x += 2) border.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y += 2) border.push(y * w, y * w + w - 1);
  let clear = 0;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 10) clear++;
  if (clear > w * h * 0.03 || border.filter((p) => d[p * 4 + 3] < 10).length > border.length * 0.6) return { ...plain, clean: true, skin: 0 }; // schon transparent
  const med = [0, 1, 2].map((c) => border.map((p) => d[p * 4 + c]).sort((a, b) => a - b)[border.length >> 1]);
  const far = (p: number) => Math.abs(d[p * 4] - med[0]) + Math.abs(d[p * 4 + 1] - med[1]) + Math.abs(d[p * 4 + 2] - med[2]);
  const start = border.filter((p) => far(p) < 42);
  if (start.length < border.length * 0.62) return plain;

  const bg = new Uint8Array(w * h);
  const stack = start;
  for (const p of stack) bg[p] = 1;
  while (stack.length) {
    const p = stack.pop()!, x = p % w;
    for (const q of [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, p - w, p + w]) {
      if (q < 0 || q >= w * h || bg[q]) continue;
      const step = Math.abs(d[q * 4] - d[p * 4]) + Math.abs(d[q * 4 + 1] - d[p * 4 + 1]) + Math.abs(d[q * 4 + 2] - d[p * 4 + 2]);
      // nah an der Hintergrundfarbe, oder weicher Schattenverlauf
      if (far(q) < 40 || (far(q) < 90 && step < 7)) { bg[q] = 1; stack.push(q); }
    }
  }
  let x0 = w, x1 = 0, y0 = h, y1 = 0, n = 0, skin = 0, rim = 0;
  const alpha = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) {
    if (bg[p]) continue;
    const x = p % w, y = (p / w) | 0;
    let edge = 0;
    if (x > 0 && bg[p - 1]) edge++; if (x < w - 1 && bg[p + 1]) edge++;
    if (y > 0 && bg[p - w]) edge++; if (y < h - 1 && bg[p + w]) edge++;
    alpha[p] = edge >= 3 ? 0 : edge ? 150 : 255;
    if (!alpha[p]) continue;
    n++; if (edge) rim++;
    const r = d[p * 4], g = d[p * 4 + 1], b = d[p * 4 + 2];
    if (r > 95 && g > 45 && b > 25 && r > g + 14 && g > b && r - b < 120 && r - b > 25) skin++;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  const share = n / (w * h);
  if (share < 0.05 || share > 0.95) return plain;
  // Weißes Teil auf weißem Grund: übrig bleiben Fetzen. Dann lieber das ganze Foto zeigen.
  const solid = n / ((x1 - x0 + 1) * (y1 - y0 + 1));
  if (solid < 0.2 || (solid < 0.42 && rim / n > 0.09) || rim / n > 0.25) return plain;
  for (let p = 0; p < w * h; p++) d[p * 4 + 3] = alpha[p];
  cx.putImageData(data, 0, 0);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const out = document.createElement('canvas');
  out.width = cw; out.height = ch;
  out.getContext('2d')!.drawImage(cv, x0, y0, cw, ch, 0, 0, cw, ch);
  const blob = await new Promise<Blob | null>((ok) => out.toBlob(ok, 'image/webp', 0.9));
  if (!blob) return plain;
  return { url: URL.createObjectURL(blob), ratio: cw / ch, clean: true, skin: skin / n };
}
/** Bestes Bild fürs Moodboard: sauberer Hintergrund, möglichst ohne Model */
export const bestImage = async (srcs: string[], cat?: string) => (await rateImages(srcs, cat)).index;
/** quality ab etwa 1.7 heißt: freigestelltes Teil ohne Person */
export async function rateImages(srcs: string[], cat?: string): Promise<{ index: number; quality: number; ratio: number }> {
  const res = await Promise.all(srcs.map((s) => cutout(s).catch(() => null)));
  const out = { index: 0, quality: -9, ratio: 1 };
  res.forEach((r, i) => {
    if (!r) return;
    let q = (r.clean ? 2 : 0) - Math.min(r.skin, 0.4) * 5 - i * 0.03;
    // Hochkant-Umriss bei Oberteil, Schuh oder Tasche = ganze Person im Bild
    if (r.clean && cat !== 'pants' && cat !== 'skirts' && r.ratio < 0.66) q -= 1.2;
    if (r.clean && (cat === 'pants' || cat === 'skirts') && r.ratio < 0.36) q -= 1.2;
    if (q > out.quality) { out.quality = q; out.index = i; out.ratio = r.ratio; }
  });
  return out;
}
/** Foto verkleinern, bevor es in den Speicher geht */
export async function shrink(file: Blob, max = 900): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const el = await load(url);
    const k = Math.min(1, max / Math.max(el.naturalWidth, el.naturalHeight));
    const cv = document.createElement('canvas');
    cv.width = Math.round(el.naturalWidth * k); cv.height = Math.round(el.naturalHeight * k);
    cv.getContext('2d')!.drawImage(el, 0, 0, cv.width, cv.height);
    return cv.toDataURL(file.type === 'image/png' ? 'image/webp' : 'image/jpeg', 0.84);
  } finally { URL.revokeObjectURL(url); }
}
/** Ausschnitt in Anteilen von 0 bis 1 */
export async function crop(src: string, r: { x: number; y: number; w: number; h: number }): Promise<string> {
  const el = await load(src);
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(el.naturalWidth * r.w)); cv.height = Math.max(1, Math.round(el.naturalHeight * r.h));
  cv.getContext('2d')!.drawImage(el, -el.naturalWidth * r.x, -el.naturalHeight * r.y);
  return cv.toDataURL('image/jpeg', 0.88);
}
export { load as loadImage };
