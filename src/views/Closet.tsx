import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { ArrowUpRight, Camera, Check, Crop, Plus, Trash2 } from 'lucide-react';
import { CATS, COLORS, catName, eur } from '../catalog';
import { crop, shrink } from '../cutout';
import { toast, uid, update, useStore } from '../store';
import { Chip, Empty, Sheet, go } from '../ui';
import type { Cat, Own } from '../types';
import { newFit, suggest } from './Fits';
import { parseShare, safeUrl, siteOf } from '../../scripts/finds.mjs';

export const blank = (): Own => ({ id: uid(), name: '', c: 'pants', brand: '', size: '', color: '', price: 0, img: '', added: Date.now() });
export function Closet() {
  const all = useStore((s) => s.closet);
  const closet = useMemo(() => all.filter((o) => !o.wish), [all]);
  const [cat, setCat] = useState<Cat | ''>('');
  const [edit, setEdit] = useState<Own | null>(null);
  const list = closet.filter((c) => !cat || c.c === cat);
  const form = edit && <OwnForm own={edit} known={closet.some((c) => c.id === edit.id)} onClose={() => setEdit(null)} />;
  if (!closet.length) return <><Empty title="Dein Schrank ist leer"><p>Fotografier ein Teil flach auf hellem Boden oder am Bügel vor der Wand. Der Hintergrund wird in Fits automatisch entfernt.</p><button className="btn" onClick={() => setEdit(blank())}><Plus size={18} /> Erstes Teil eintragen</button></Empty>{form}</>;
  return (
    <section>
      <div className="head"><h1>Schrank</h1><button className="btn" onClick={() => setEdit(blank())}><Plus size={18} /> Teil eintragen</button></div>
      <p className="meta">{closet.length} {closet.length === 1 ? 'Teil' : 'Teile'} im Wert von {eur(closet.reduce((s, c) => s + c.price, 0))}</p>
      <div className="scroller"><Chip on={!cat} onClick={() => setCat('')}>Alles</Chip>{CATS.filter((c) => closet.some((o) => o.c === c.id)).map((c) => <Chip key={c.id} on={cat === c.id} onClick={() => setCat(c.id)}>{c.name}</Chip>)}
        <button className="chip" onClick={async () => go(`/fit/${newFit(await suggest([], 'closet'))}`)}>Fit aus meinem Schrank</button></div>
      <div className="grid">{list.map((o) => (
        <button key={o.id} className="card" onClick={() => setEdit(o)}>
          <div className="shot">{o.img ? <img src={o.img} alt="" loading="lazy" /> : <span className="noimg">Kein Foto</span>}{o.size && <span className="tag">{o.size}</span>}</div>
          <span className="brand">{o.brand || catName(o.c)}</span><span className="name">{o.name}</span>
        </button>))}</div>
      {form}
    </section>
  );
}
export function OwnForm({ own, known, onClose }: { own: Own; known: boolean; onClose: () => void }) {
  const [o, setO] = useState(own);
  const [busy, setBusy] = useState(false);
  const [cutting, setCutting] = useState(false);
  const [link, setLink] = useState(own.url ?? '');
  const paste = (text: string) => { const p = parseShare(text); setLink(p.url || text); setO((x) => ({ ...x, url: p.url, name: x.name || p.name })); };
  const set = (p: Partial<Own>) => setO((x) => ({ ...x, ...p }));
  const save = (bought = false) => {
    if (link.trim() && !safeUrl(link.trim())) return toast('Der Link ist unvollständig. Er muss mit https:// anfangen.');
    const done = { ...o, wish: bought ? undefined : o.wish, name: o.name.trim() || `${COLORS[o.color]?.[0] ?? ''} ${catName(o.c)}`.trim() };
    update((s) => ({
      closet: known ? s.closet.map((c) => (c.id === o.id ? done : c)) : [done, ...s.closet],
      fits: s.fits.map((f) => ({ ...f, pieces: f.pieces.map((p) => (p.own && p.ref === o.id ? { ...p, name: done.name, brand: done.brand, c: done.c, price: done.wish ? done.price : 0 } : p)) })),
    }));
    if (bought) toast('Liegt jetzt in deinem Schrank.', { label: 'Ansehen', run: () => go('/schrank') });
    onClose();
  };
  const remove = () => {
    let before: Parameters<Parameters<typeof update>[0]>[0];
    update((s) => { before = s; return { closet: s.closet.filter((c) => c.id !== o.id), fits: s.fits.map((f) => ({ ...f, pieces: f.pieces.filter((p) => !(p.own && p.ref === o.id)) })) }; });
    toast('Teil entfernt.', { label: 'Rückgängig', run: () => update(() => ({ closet: before.closet, fits: before.fits })) });
    onClose();
  };
  const file = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try { set({ img: await shrink(f, o.wish ? 1800 : 900) }); } catch { toast('Dieses Bild kann der Browser nicht lesen. JPG oder PNG klappt immer.'); }
    setBusy(false);
  };
  return (
    <Sheet title={o.wish ? (known ? 'Fund bearbeiten' : 'Fund speichern') : known ? 'Teil bearbeiten' : 'Teil eintragen'} onClose={onClose}
      foot={<>{known && <button className="btn soft" onClick={remove}><Trash2 size={18} /> Entfernen</button>}<button className="btn" disabled={busy || cutting} onClick={() => save()}>Speichern</button></>}>
      {o.wish && <div className="fields single"><label>Link zur Anzeige<input id="o-url" value={link} onChange={(e) => paste(e.target.value)} placeholder="Aus Vinted oder Kleinanzeigen einfügen" autoCapitalize="off" /></label></div>}
      {known && o.wish && <div className="wrap findacts">{o.url && <a className="btn soft" href={o.url} target="_blank" rel="noopener noreferrer">Bei {siteOf(o.url)} öffnen <ArrowUpRight size={18} /></a>}<button className="btn soft" onClick={() => save(true)}><Check size={18} /> Gekauft</button></div>}
      {cutting ? <Cropper src={o.img} onDone={(img) => { if (img) set({ img }); setCutting(false); }} /> : <>
        <label className="photo">{o.img ? <img src={o.img} alt="Foto des Teils" /> : <><Camera size={28} /><span>{busy ? 'Lädt …' : o.wish ? 'Screenshot oder Foto auswählen' : 'Foto aufnehmen oder auswählen'}</span></>}
          <input id="photo" type="file" accept="image/*" onChange={(e) => file(e.target.files?.[0])} /></label>
        {o.img.startsWith('data:') && <button className="btn soft cropbtn" onClick={() => setCutting(true)}><Crop size={18} /> Zuschneiden</button>}
      </>}
      <h3>Kategorie</h3>
      <div className="wrap">{CATS.map((c) => <Chip key={c.id} on={o.c === c.id} onClick={() => set({ c: c.id })}>{c.name}</Chip>)}</div>
      <div className="fields">
        <label>Name<input id="o-name" value={o.name} onChange={(e) => set({ name: e.target.value })} placeholder="Schwarze Baggy" /></label>
        <label>Marke<input id="o-brand" value={o.brand} onChange={(e) => set({ brand: e.target.value })} placeholder="Southpole" /></label>
        <label>Größe<input id="o-size" value={o.size} onChange={(e) => set({ size: e.target.value })} placeholder="W32" /></label>
        <label>{o.wish ? 'Preis in €' : 'Bezahlt in €'}<input id="o-price" type="number" inputMode="decimal" min={0} value={o.price || ''} onChange={(e) => set({ price: Math.max(0, +e.target.value || 0) })} placeholder="15" /></label>
      </div>
      <h3>Farbe</h3>
      <div className="wrap">{Object.entries(COLORS).map(([id, [n, hex]]) => <Chip key={id} on={o.color === id} onClick={() => set({ color: o.color === id ? '' : id })}><i className="dot" style={{ background: hex }} />{n}</Chip>)}</div>
    </Sheet>
  );
}
type Rect = { x: number; y: number; w: number; h: number };
/** Rahmen aufziehen, damit vom Screenshot nur das Teil bleibt */
function Cropper({ src, onDone }: { src: string; onDone: (img: string | null) => void }) {
  const [r, setR] = useState<Rect | null>(null);
  const from = useRef<{ x: number; y: number } | null>(null);
  const at = (e: PointerEvent<HTMLElement>) => { const b = e.currentTarget.getBoundingClientRect(), c = (n: number) => Math.min(1, Math.max(0, n)); return { x: c((e.clientX - b.left) / b.width), y: c((e.clientY - b.top) / b.height) }; };
  const ok = !!r && r.w > 0.05 && r.h > 0.05;
  const apply = async () => { try { onDone(await crop(src, r!)); } catch { toast('Zuschneiden hat nicht geklappt.'); onDone(null); } };
  return (
    <div className="cropper">
      <p className="meta">Zieh einen Rahmen um das Teil.</p>
      <div className="cropbox" onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); from.current = at(e); setR(null); }}
        onPointerMove={(e) => { const a = from.current; if (!a) return; const b = at(e); setR({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) }); }}
        onPointerUp={() => { from.current = null; }} onPointerCancel={() => { from.current = null; }}>
        <img src={src} alt="Bild zum Zuschneiden" draggable={false} onLoad={(e) => e.currentTarget.closest('.cropper')?.scrollIntoView({ block: 'start' })} />
        {r && <i style={{ left: `${r.x * 100}%`, top: `${r.y * 100}%`, width: `${r.w * 100}%`, height: `${r.h * 100}%` }} />}
      </div>
      <div className="wrap mid"><button className="btn soft" onClick={() => onDone(null)}>Abbrechen</button><button className="btn" disabled={!ok} onClick={apply}>Übernehmen</button></div>
    </div>
  );
}
