import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { ArrowUpRight, Brush, Camera, Check, Crop, Images, Plus, Scissors, Trash2 } from 'lucide-react';
import { CATS, COLORS, catName, eur } from '../catalog';
import { autocut } from '../autocut';
import { crop, shrink } from '../cutout';
import { getState, toast, uid, update, useStore } from '../store';
import { Chip, Empty, Sheet, go, shotOf } from '../ui';
import type { Cat, Own } from '../types';
import { Retouch } from './Retouch';
import { WorthIt } from './Worth';
import { thingOf } from '../worth';
import { newFit, suggest } from './Fits';
import { AgentLinks } from './Taobao';
import { parseShare, safeUrl, siteOf } from '../../scripts/finds.mjs';

export const blank = (): Own => ({ id: uid(), name: '', c: 'pants', brand: '', size: '', color: '', price: 0, img: '', added: Date.now() });
/** Eigenes Foto? Bilder von Vinted sind nur verlinkt und lassen sich nicht bearbeiten. */
const mine = (img: string) => img.startsWith('data:');
/** Ältere Teile ohne Freistellung nachholen, eins nach dem anderen */
let working = false;
async function cutAll(tell: (left: number) => void) {
  if (working) return;
  working = true;
  try {
    const todo = () => getState().closet.filter((o) => !o.wish && mine(o.img) && !o.cut);
    for (let o = todo()[0]; o; o = todo()[0]) {
      tell(todo().length);
      const src = o.img, id = o.id;
      let r;
      try { r = await autocut(src); } catch { break; } // offline oder zu alter Browser: beim nächsten Öffnen wieder
      update((s) => ({ closet: s.closet.map((c) => (c.id === id && c.img === src ? { ...c, ...cutFields(src, r) } : c)) }));
    }
  } finally { working = false; tell(0); }
}
const cutFields = (raw: string, r: Awaited<ReturnType<typeof autocut>>): Partial<Own> => (r.ok ? { img: r.img, raw, cut: 'auto', box: r.box, ratio: r.ratio } : { img: raw, raw: undefined, cut: 'no', box: undefined, ratio: undefined });

export function Closet() {
  const all = useStore((s) => s.closet);
  const closet = useMemo(() => all.filter((o) => !o.wish), [all]);
  const [cat, setCat] = useState<Cat | ''>('');
  const [edit, setEdit] = useState<Own | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [step, setStep] = useState(0);
  const [left, setLeft] = useState(0);
  const waiting = closet.some((o) => mine(o.img) && !o.cut);
  useEffect(() => { if (waiting) void cutAll(setLeft); }, [waiting]);
  const next = () => { if (step + 1 < files.length) { setStep(step + 1); setEdit(blank()); } else { setFiles([]); setEdit(null); } };
  const many = <label className="btn soft"><Images size={18} /> Mehrere Fotos<input id="photos" className="hide" type="file" accept="image/*" multiple onChange={(e) => {
    const f = [...(e.target.files ?? [])]; e.target.value = '';
    if (f.length) { setFiles(f); setStep(0); setEdit(blank()); }
  }} /></label>;
  const list = closet.filter((c) => !cat || c.c === cat);
  const form = edit && <OwnForm key={edit.id} own={edit} known={closet.some((c) => c.id === edit.id)} file={files[step]} step={files.length > 1 ? `${step + 1} von ${files.length}` : ''} onSaved={files.length ? next : undefined} onClose={() => { setFiles([]); setEdit(null); }} />;
  if (!closet.length) return <><Empty title="Dein Schrank ist leer"><p>Fotografier jedes Teil einzeln und ganz im Bild, flach auf dem Boden oder am Bügel. Der Hintergrund verschwindet automatisch.</p><button className="btn" onClick={() => setEdit(blank())}><Plus size={18} /> Erstes Teil eintragen</button>{many}</Empty>{form}</>;
  return (
    <section>
      <div className="head"><h1>Schrank</h1><div className="wrap">{many}<button className="btn" onClick={() => setEdit(blank())}><Plus size={18} /> Teil eintragen</button></div></div>
      <p className="meta">{closet.length} {closet.length === 1 ? 'Teil' : 'Teile'} im Wert von {eur(closet.reduce((s, c) => s + c.price, 0))}{left > 0 && <span role="status">. Stelle noch {left} {left === 1 ? 'Foto' : 'Fotos'} frei …</span>}</p>
      <div className="scroller"><Chip on={!cat} onClick={() => setCat('')}>Alles</Chip>{CATS.filter((c) => closet.some((o) => o.c === c.id)).map((c) => <Chip key={c.id} on={cat === c.id} onClick={() => setCat(c.id)}>{c.name}</Chip>)}
        <button className="chip" onClick={async () => go(`/fit/${newFit(await suggest([], 'closet'))}`)}>Fit aus meinem Schrank</button></div>
      <div className="grid">{list.map((o) => (
        <button key={o.id} className="card" onClick={() => setEdit(o)}>
          <div className={shotOf(o)}>{o.img ? <img src={o.img} alt="" loading="lazy" /> : <span className="noimg">Kein Foto</span>}{o.size && <span className="tag">{o.size}</span>}</div>
          <span className="brand">{o.brand || catName(o.c)}</span><span className="name">{o.name}</span>
        </button>))}</div>
      {form}
    </section>
  );
}
export function OwnForm({ own, known, onClose, file: first, step, onSaved }: { own: Own; known: boolean; onClose: () => void; file?: File; step?: string; onSaved?: () => void }) {
  const [o, setO] = useState(own);
  const [busy, setBusy] = useState(false);
  const [cutting, setCutting] = useState(false);
  const [fixing, setFixing] = useState(false);
  const [picked, setPicked] = useState(known);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; if (first) void file(first); return () => { alive.current = false; }; }, []);
  const editing = cutting || fixing;
  const [link, setLink] = useState(own.url ?? '');
  const paste = (text: string) => { const p = parseShare(text); setLink(p.url || text); setO((x) => ({ ...x, url: p.url, name: x.name || p.name })); };
  const set = (p: Partial<Own>) => setO((x) => ({ ...x, ...p }));
  const save = (bought = false) => {
    if (link.trim() && !safeUrl(link.trim())) return toast('Der Link ist unvollständig. Er muss mit https:// anfangen.');
    const done = { ...o, wish: bought ? undefined : o.wish, name: o.name.trim() || [ONE[o.c], COLORS[o.color]?.[0].toLowerCase()].filter(Boolean).join(', ') };
    update((s) => ({
      closet: known ? s.closet.map((c) => (c.id === o.id ? done : c)) : [done, ...s.closet],
      fits: s.fits.map((f) => ({ ...f, pieces: f.pieces.map((p) => (p.own && p.ref === o.id ? { ...p, name: done.name, brand: done.brand, c: done.c, price: done.wish ? done.price : 0 } : p)) })),
    }));
    if (onSaved) return onSaved();
    if (bought) toast('Liegt jetzt in deinem Schrank.', { label: 'Ansehen', run: () => go('/schrank') });
    onClose();
  };
  const remove = () => {
    let before: Parameters<Parameters<typeof update>[0]>[0];
    update((s) => { before = s; return { closet: s.closet.filter((c) => c.id !== o.id), fits: s.fits.map((f) => ({ ...f, pieces: f.pieces.filter((p) => !(p.own && p.ref === o.id)) })) }; });
    toast('Teil entfernt.', { label: 'Rückgängig', run: () => update(() => ({ closet: before.closet, fits: before.fits })) });
    onClose();
  };
  /** Hintergrund entfernen; bei neuen Teilen Kategorie und Farbe gleich mit raten */
  const cutIt = async (raw: string) => {
    setBusy(true);
    set({ img: raw, raw: undefined, cut: 'no', box: undefined, ratio: undefined });
    try {
      const r = await autocut(raw);
      if (!alive.current) return;
      setO((x) => ({ ...x, ...cutFields(raw, r), ...(r.ok && (!picked || x.open) && { c: r.kind, open: undefined }), ...(r.ok && !x.color && { color: r.color }) }));
      if (!r.ok) toast('Kein einzelnes Teil erkannt. Zuschneiden hilft, oder ein Foto, auf dem das Teil ganz drauf ist.');
    } catch { toast('Freistellen klappt gerade nicht. Beim ersten Mal braucht es Internet.'); set({ cut: undefined }); }
    if (alive.current) setBusy(false);
  };
  const file = async (f?: File) => {
    if (!f) return;
    setBusy(true);
    try { await cutIt(await shrink(f, o.wish ? 1800 : 1200)); } catch { toast('Dieses Bild kann der Browser nicht lesen. JPG oder PNG klappt immer.'); }
    setBusy(false);
  };
  return (
    <Sheet title={o.wish ? (known ? 'Fund bearbeiten' : 'Fund speichern') : known ? 'Teil bearbeiten' : step ? `Teil ${step}` : 'Teil eintragen'} onClose={onClose}
      foot={editing ? undefined : <>{known && <button className="btn soft" onClick={remove}><Trash2 size={18} /> Entfernen</button>}{step && <button className="btn soft" onClick={onSaved}>Überspringen</button>}<button className="btn" disabled={busy} onClick={() => save()}>{step ? 'Weiter' : 'Speichern'}</button></>}>
      {o.wish && <div className="fields single"><label>Link zur Anzeige<input id="o-url" value={link} onChange={(e) => paste(e.target.value)} placeholder="Aus Vinted oder Kleinanzeigen einfügen" autoCapitalize="off" /></label></div>}
      {o.wish && <AgentLinks text={link} />}
      {known && o.wish && <div className="wrap findacts">{o.url && <a className="btn soft" href={o.url} target="_blank" rel="noopener noreferrer">Bei {siteOf(o.url)} öffnen <ArrowUpRight size={18} /></a>}<button className="btn soft" onClick={() => save(true)}><Check size={18} /> Gekauft</button></div>}
      {cutting ? <Cropper src={o.raw ?? o.img} onDone={(img) => { setCutting(false); if (img) void cutIt(img); }} />
        : fixing ? <Retouch raw={o.raw!} img={o.img} box={o.box!} onDone={(r) => { setFixing(false); if (r) set({ img: r.img, box: r.box, ratio: r.ratio }); }} /> : <>
        <label className={`photo ${o.cut === 'auto' ? 'clear' : ''} ${busy ? 'busy' : ''}`}>{o.img ? <img src={o.img} alt="Foto des Teils" /> : <><Camera size={28} /><span>{busy ? 'Lädt …' : o.wish ? 'Screenshot oder Foto auswählen' : 'Foto aufnehmen oder auswählen'}</span></>}
          {busy && o.img && <span className="tag" role="status">Hintergrund wird entfernt …</span>}
          <input id="photo" type="file" accept="image/*" disabled={busy} onChange={(e) => file(e.target.files?.[0])} /></label>
        {o.img && !busy && !mine(o.img) && <p className="meta">Bild von Vinted. Zum Freistellen lade einen Screenshot hoch.</p>}
        {mine(o.img) && !busy && <div className="wrap phototools">
          {o.cut === 'auto' && o.raw && o.box && <button className="chip" onClick={() => setFixing(true)}><Brush size={16} /> Nachbessern</button>}
          <button className="chip" onClick={() => setCutting(true)}><Crop size={16} /> Zuschneiden</button>
          {o.cut === 'auto' && o.raw ? <button className="chip" onClick={() => set({ img: o.raw!, raw: undefined, cut: 'no', box: undefined, ratio: undefined })}>Original behalten</button>
            : o.cut !== 'auto' && <button className="chip" onClick={() => cutIt(o.img)}><Scissors size={16} /> Freistellen</button>}
        </div>}
      </>}
      {known && o.wish && !editing && <WorthIt thing={thingOf(o)} />}
      <h3>Kategorie</h3>
      <div className="wrap">{CATS.map((c) => <Chip key={c.id} on={!o.open && o.c === c.id} onClick={() => { setPicked(true); set({ c: c.id, open: undefined }); }}>{c.name}</Chip>)}</div>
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
const ONE: Record<Cat, string> = { pants: 'Hose', jackets: 'Jacke', hoodies: 'Hoodie', tops: 'Top', skirts: 'Rock', shoes: 'Schuhe', acc: 'Accessoire' };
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
