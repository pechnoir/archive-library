import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Brush, Eraser, Undo2 } from 'lucide-react';
import { trim, type CutResult } from '../autocut';
import { loadImage } from '../cutout';
import { toast } from '../store';
import { Chip } from '../ui';

/** Freigestelltes von Hand nachbessern: Radierer nimmt weg, Pinsel holt das Original zurück */
export function Retouch({ raw, img, box, onDone }: { raw: string; img: string; box: [number, number, number, number]; onDone: (r: Omit<CutResult, 'ok'> | null) => void }) {
  const view = useRef<HTMLCanvasElement>(null);
  const orig = useRef<HTMLImageElement | null>(null);
  const last = useRef<{ x: number; y: number } | null>(null);
  const steps = useRef<ImageData[]>([]);
  const [undo, setUndo] = useState(0);
  const [erase, setErase] = useState(true);
  const [size, setSize] = useState(6);
  useEffect(() => {
    let on = true;
    void Promise.all([loadImage(raw), loadImage(img)]).then(([o, c]) => {
      const cv = view.current;
      if (!on || !cv) return;
      orig.current = o;
      const k = Math.min(1, 900 / Math.max(o.naturalWidth, o.naturalHeight));
      cv.width = Math.round(o.naturalWidth * k); cv.height = Math.round(o.naturalHeight * k);
      cv.getContext('2d')!.drawImage(c, box[0] * cv.width, box[1] * cv.height, box[2] * cv.width, box[3] * cv.height);
      cv.closest('.cropper')?.scrollIntoView({ block: 'start' });
    }).catch(() => { toast('Das Original lässt sich gerade nicht laden.'); onDone(null); });
    return () => { on = false; };
  }, []);
  const paint = (e: PointerEvent<HTMLCanvasElement>) => {
    const cv = view.current!, cx = cv.getContext('2d')!, b = cv.getBoundingClientRect();
    const to = { x: ((e.clientX - b.left) / b.width) * cv.width, y: ((e.clientY - b.top) / b.height) * cv.height }, from = last.current ?? to;
    const r = (size / 100) * cv.width, len = Math.hypot(to.x - from.x, to.y - from.y), n = Math.max(1, Math.ceil(len / (r / 2)));
    cx.save(); cx.beginPath();
    for (let i = 0; i <= n; i++) { const x = from.x + ((to.x - from.x) * i) / n, y = from.y + ((to.y - from.y) * i) / n; cx.moveTo(x + r, y); cx.arc(x, y, r, 0, 7); }
    if (erase) { cx.globalCompositeOperation = 'destination-out'; cx.fill(); } else { cx.clip(); cx.drawImage(orig.current!, 0, 0, cv.width, cv.height); }
    cx.restore();
    last.current = to;
  };
  const back = () => { const s = steps.current.pop(); if (s) view.current!.getContext('2d')!.putImageData(s, 0, 0); setUndo(steps.current.length); };
  return (
    <div className="cropper">
      <div className="wrap"><Chip on={erase} onClick={() => setErase(true)}><Eraser size={16} /> Wegradieren</Chip><Chip on={!erase} onClick={() => setErase(false)}><Brush size={16} /> Zurückholen</Chip><button className="chip" disabled={!undo} onClick={back}><Undo2 size={16} /> Zurück</button></div>
      <canvas ref={view} className="retouch" onPointerDown={(e) => {
        if (!orig.current) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        steps.current.push(e.currentTarget.getContext('2d')!.getImageData(0, 0, e.currentTarget.width, e.currentTarget.height));
        if (steps.current.length > 8) steps.current.shift();
        setUndo(steps.current.length); last.current = null; paint(e);
      }} onPointerMove={(e) => { if (last.current) paint(e); }} onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }} />
      <label className="meta" htmlFor="brush">Pinselgröße</label>
      <input id="brush" type="range" min={1.5} max={16} step={0.5} value={size} onChange={(e) => setSize(+e.target.value)} />
      <div className="wrap mid"><button className="btn soft" onClick={() => onDone(null)}>Abbrechen</button><button className="btn" onClick={() => { const t = trim(view.current!); if (t) onDone(t); else toast('Es ist nichts mehr vom Teil übrig.'); }}>Übernehmen</button></div>
    </div>
  );
}
