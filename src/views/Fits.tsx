import { useEffect, useMemo, useRef, useState, type PointerEvent as PE } from 'react';
import { BringToFront, ChevronLeft, Copy, Download, FlipHorizontal2, ImageIcon, Minus, Plus, RotateCw, Scissors, SendToBack, Shuffle, Trash2 } from 'lucide-react';
import { CATS, NO_FILTER, brandOf, byId, catalog, eur, fits as fitsMe, genderOk, img, search } from '../catalog';
import { bestImage, cutout, loadImage, rateImages, type Cut } from '../cutout';
import { download, getState, toast, uid, update, useStore } from '../store';
import { Chip, Empty, Sheet, Tribal, go, itemPath, shotOf } from '../ui';
import { SIDE } from '../tribal';
import { siteOf } from '../../scripts/finds.mjs';
import type { Cat, Fit, Item, Own, Piece } from '../types';

/** Startposition je Kategorie: Mitte x, y und Breite in % */
const SPOT: Record<Cat, [number, number, number]> = {
  pants: [50, 66, 40], skirts: [50, 58, 36], tops: [40, 27, 36], hoodies: [38, 28, 42], jackets: [66, 29, 42], shoes: [80, 86, 26], acc: [17, 60, 20],
};
/** „+“ = Farbe mit Tribal-Ornament dahinter */
const BGS = ['#9c0f1c+', '#9c0f1c', '#141011+', '#2b2526', '#b9b2b2', '#ffffff'];
const ground = (bg: string) => bg.replace('+', '');
const ornament = (bg: string) => (bg.endsWith('+') ? <div className={bg.startsWith('#14') ? 'back red' : 'back'}><Tribal kind="side" /><Tribal kind="side" /></div> : null);
/** Größte Starthöhe in % der Fläche, damit lange Hosen nicht unten rausfallen */
const TALL: Record<Cat, number> = { pants: 62, skirts: 48, tops: 42, hoodies: 44, jackets: 46, shoes: 24, acc: 24 };
const fitWidth = (c: Cat, w: number, ratio: number) => Math.min(w, (TALL[c] * ratio) / 0.8);
const place = (c: Cat, n = 0) => { const [x, y, w] = SPOT[c]; return { x: x + n * 6, y: y + n * 5, w, r: 0 }; };
export const pieceFrom = (i: Item, n = 0): Piece => ({ key: uid(), ref: i.id, own: false, name: i.t, brand: brandOf(i), c: i.c, price: i.p, imgs: i.i, img: -1, cut: true, ...place(i.c, n) });
export const pieceOwn = (o: Own, n = 0): Piece => ({ key: uid(), ref: o.id, own: true, name: o.name, brand: o.brand, c: o.c, price: o.wish ? o.price : 0, imgs: [], img: 0, cut: true, ...place(o.c, n), ...(o.ratio && { w: fitWidth(o.c, SPOT[o.c][2], o.ratio) }) });
export function newFit(pieces: Piece[]) {
  const id = uid();
  const used = getState().fits.map((f) => f.name);
  let n = 1; while (used.includes(`Fit ${n}`)) n++;
  update((s) => ({ fits: [{ id, name: `Fit ${n}`, bg: BGS[0], pieces, updated: Date.now() }, ...s.fits] }));
  return id;
}
const rnd = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
/** Ergänzt fehlende Slots, stilistisch passend, in Größe und Budget. Schrank geht vor, wenn vorhanden. */
export async function suggest(have: Piece[], source: 'closet' | 'mix'): Promise<Piece[]> {
  const { profile } = getState();
  const closet = getState().closet.filter((o) => !o.wish);
  const taken = new Set(have.map((p) => p.c));
  const styles = have.flatMap((p) => byId.get(p.ref)?.y ?? []);
  if (!styles.length) styles.push(rnd(['baggy', 'china', 'opium', 'grunge', 'y2k']));
  const slots: Cat[] = ['pants', Math.random() < 0.6 ? 'tops' : 'hoodies', 'jackets', 'shoes', 'acc'];
  const open = slots.filter((c) => !taken.has(c) && !(c === 'pants' && taken.has('skirts')) && !((c === 'tops' || c === 'hoodies') && (taken.has('tops') || taken.has('hoodies'))));
  const found = await Promise.all(open.map(async (c): Promise<Piece | null> => {
    const own = closet.filter((o) => o.c === c || (source === 'closet' && c === 'tops' && o.c === 'hoodies') || (source === 'closet' && c === 'pants' && o.c === 'skirts'));
    if (own.length && (source === 'closet' || Math.random() < 0.5)) return pieceOwn(rnd(own));
    if (source === 'closet') return null;
    const pool = catalog.items.filter((i) => i.c === c && i.p <= profile.budget && genderOk(i, profile.gender) && fitsMe(i, profile) !== false && i.k !== 'other' && i.k !== 'shorts')
      .map((i) => [i.y.filter((y) => styles.includes(y)).length + Math.random() * 1.8, i] as const).sort((a, b) => b[0] - a[0]).slice(0, 6).map(([, i]) => i);
    // Nacheinander paarweise prüfen, bis sich ein Teil sauber ohne Model freistellen lässt
    const rated: { i: Item; index: number; quality: number; ratio: number }[] = [];
    for (let n = 0; n < pool.length && !rated.some((r) => r.quality > 1.7); n += 2)
      rated.push(...await Promise.all(pool.slice(n, n + 2).map(async (i) => ({ i, ...(await rateImages(i.i.map((s) => img(s, 640)), c)) }))));
    const best = rated.sort((a, b) => b.quality - a.quality)[0];
    return best ? { ...pieceFrom(best.i), img: best.index, w: fitWidth(c, SPOT[c][2], best.ratio) } : null;
  }));
  return found.filter((p) => p !== null);
}
/** Funde kosten noch Geld, der Schrank nicht */
const wishOf = (p: Piece) => (p.own ? getState().closet.find((o) => o.id === p.ref && o.wish) : undefined);
const cost = (f: Fit) => f.pieces.reduce((s, p) => s + (p.own ? wishOf(p)?.price ?? 0 : byId.get(p.ref)?.p ?? p.price), 0);
const srcsOf = (p: Piece, closet: Own[]) => (p.own ? [closet.find((o) => o.id === p.ref)?.img ?? ''].filter(Boolean) : p.imgs.map((i) => img(i, 640)));

function PieceImg({ p, onChosen }: { p: Piece; onChosen?: (img: number, ratio: number) => void }) {
  const own = useStore((s) => (p.own ? s.closet.find((o) => o.id === p.ref)?.img : undefined));
  const srcs = useMemo(() => (p.own ? (own ? [own] : []) : p.imgs.map((i) => img(i, 640))), [own, p.imgs, p.own]);
  const [cut, setCut] = useState<Cut | null>(null);
  const [at, setAt] = useState(Math.max(0, p.img));
  useEffect(() => {
    let on = true;
    setCut(null);
    if (!srcs.length) return;
    (async () => {
      const first = p.img < 0 ? await rateImages(srcs, p.c) : null;
      const n = first?.index ?? p.img;
      if (!on) return;
      setAt(n);
      if (first && onChosen) return onChosen(n, first.ratio);
      if (p.cut) { const c = await cutout(srcs[n]).catch(() => null); if (on) setCut(c); }
    })();
    return () => { on = false; };
  }, [srcs, p.img, p.cut, p.c]);
  if (!srcs.length) return <span className="ph">{p.name}</span>;
  const src = p.cut && cut ? cut.url : srcs[Math.min(at, srcs.length - 1)];
  return <img src={src} alt={p.name} draggable={false} className={p.cut && cut?.clean ? 'cut' : 'raw'} style={{ transform: p.flip ? 'scaleX(-1)' : undefined }} />;
}
const style = (p: Piece) => ({ left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%`, transform: `translate(-50%,-50%) rotate(${p.r}deg)` });

export function Fits() {
  const list = useStore((s) => s.fits);
  const make = () => go(`/fit/${newFit([])}`);
  const [busy, setBusy] = useState(false);
  const roll = async () => { setBusy(true); go(`/fit/${newFit(await suggest([], 'mix'))}`); };
  if (!list.length) return <Empty title="Bau deinen ersten Fit"><p>Zieh Teile aus der Bibliothek und deinem Schrank auf eine Fläche. Oder lass dir einen Vorschlag in deiner Größe und deinem Budget machen.</p><div className="wrap mid"><button className="btn" disabled={busy} onClick={roll}><Shuffle size={18} /> {busy ? 'Suche Teile …' : 'Vorschlag machen'}</button><button className="btn soft" onClick={make}><Plus size={18} /> Leer anfangen</button></div></Empty>;
  return (
    <section>
      <div className="head"><h1>Fits</h1><div className="wrap"><button className="btn soft" disabled={busy} onClick={roll}><Shuffle size={18} /> {busy ? 'Suche Teile …' : 'Vorschlag'}</button><button className="btn" onClick={make}><Plus size={18} /> Neuer Fit</button></div></div>
      <div className="grid fits">{list.map((f) => (
        <a key={f.id} className="card" href={`#/fit/${f.id}`}><div className="board mini" style={{ background: ground(f.bg) }}>{ornament(f.bg)}{f.pieces.map((p) => <div key={p.key} className="piece" style={style(p)}><PieceImg p={p} /></div>)}</div>
          <span className="name">{f.name}</span><span className="price">{cost(f) ? `noch ${eur(cost(f))}` : f.pieces.length ? 'Alles in deinem Schrank' : 'Leer'}</span></a>))}</div>
    </section>
  );
}

export function FitEditor({ id }: { id: string }) {
  const fit = useStore((s) => s.fits.find((f) => f.id === id));
  useStore((s) => s.closet);
  const [sel, setSel] = useState('');
  const [add, setAdd] = useState(false);
  const [busy, setBusy] = useState(false);
  const board = useRef<HTMLDivElement>(null);
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const grab = useRef<{ key: string; d: number; a: number; w: number; r: number } | null>(null);
  if (!fit) return <Empty title="Diesen Fit gibt es nicht mehr"><button className="btn" onClick={() => go('/fits')}>Zu deinen Fits</button></Empty>;

  const save = (p: Partial<Fit>) => update((s) => ({ fits: s.fits.map((f) => (f.id === id ? { ...f, ...p, updated: Date.now() } : f)) }));
  const change = (key: string, fn: (p: Piece) => Partial<Piece>) => update((s) => ({ fits: s.fits.map((f) => (f.id === id ? { ...f, updated: Date.now(), pieces: f.pieces.map((p) => (p.key === key ? { ...p, ...fn(p) } : p)) } : f)) }));
  const cur = fit.pieces.find((p) => p.key === sel);
  const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
  const spread = () => { const [a, b] = [...ptrs.current.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI }; };
  const down = (e: PE, key: string) => {
    e.stopPropagation(); e.preventDefault();
    (e.currentTarget as HTMLElement).focus({ preventScroll: true });
    board.current!.setPointerCapture(e.pointerId);
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.current.size === 1) { setSel(key); grab.current = { key, d: 0, a: 0, w: 0, r: 0 }; } else pinch();
  };
  const pinch = () => { const p = fit.pieces.find((x) => x.key === grab.current?.key); if (p && ptrs.current.size === 2) grab.current = { key: p.key, ...spread(), w: p.w, r: p.r }; };
  const move = (e: PE) => {
    const old = ptrs.current.get(e.pointerId);
    if (!old || !grab.current) return;
    const g = grab.current, box = board.current!.getBoundingClientRect();
    const dx = ((e.clientX - old.x) / box.width) * 100, dy = ((e.clientY - old.y) / box.height) * 100;
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.current.size === 1) change(g.key, (p) => ({ x: clamp(p.x + dx, 0, 100), y: clamp(p.y + dy, 0, 100) }));
    else if (ptrs.current.size === 2 && g.d) { const n = spread(); change(g.key, () => ({ w: clamp((g.w * n.d) / g.d, 6, 130), r: Math.round(g.r + n.a - g.a) })); }
  };
  const up = (e: PE) => { ptrs.current.delete(e.pointerId); if (!ptrs.current.size) grab.current = null; };
  const keys = (e: React.KeyboardEvent, p: Piece) => {
    const step = e.shiftKey ? 5 : 1;
    const act: Record<string, () => void> = {
      ArrowLeft: () => change(p.key, (q) => ({ x: clamp(q.x - step, 0, 100) })), ArrowRight: () => change(p.key, (q) => ({ x: clamp(q.x + step, 0, 100) })),
      ArrowUp: () => change(p.key, (q) => ({ y: clamp(q.y - step, 0, 100) })), ArrowDown: () => change(p.key, (q) => ({ y: clamp(q.y + step, 0, 100) })),
      '+': () => change(p.key, (q) => ({ w: clamp(q.w * 1.08, 6, 130) })), '-': () => change(p.key, (q) => ({ w: clamp(q.w / 1.08, 6, 130) })),
      Delete: () => drop(p), Backspace: () => drop(p), Enter: () => setSel(p.key),
    };
    if (act[e.key]) { e.preventDefault(); act[e.key](); }
  };
  const drop = (p: Piece) => { const before = fit.pieces; save({ pieces: before.filter((x) => x.key !== p.key) }); setSel(''); toast(`${p.name} entfernt.`, { label: 'Rückgängig', run: () => save({ pieces: before }) }); };
  const layer = (p: Piece, top: boolean) => { const rest = fit.pieces.filter((x) => x.key !== p.key); save({ pieces: top ? [...rest, p] : [p, ...rest] }); };
  const fill = async () => {
    setBusy(true);
    const before = fit.pieces;
    const more = await suggest(before, 'mix');
    const fresh = more.length ? null : await suggest([], 'mix');
    setBusy(false);
    if (!fresh) return save({ pieces: [...(getState().fits.find((f) => f.id === id)?.pieces ?? before), ...more] });
    save({ pieces: fresh });
    toast('Neuer Vorschlag.', { label: 'Rückgängig', run: () => save({ pieces: before }) });
  };
  const share = async () => {
    try {
      const W = 1080, H = 1350, cv = Object.assign(document.createElement('canvas'), { width: W, height: H }), cx = cv.getContext('2d')!;
      cx.fillStyle = ground(fit.bg); cx.fillRect(0, 0, W, H);
      if (fit.bg.endsWith('+')) {
        cx.fillStyle = fit.bg.startsWith('#14') ? '#a50f1c' : '#5d0711';
        const art = new Path2D(SIDE), k = (H * 0.96) / 720;
        for (const side of [1, -1]) { cx.save(); cx.translate(side > 0 ? 20 * k : W - 20 * k, H * 0.02); cx.scale(k * side, k); cx.fill(art); cx.restore(); }
      }
      let missed = false;
      for (const p of fit.pieces) {
        const srcs = srcsOf(p, getState().closet);
        if (!srcs.length) continue;
        const src = srcs[p.img >= 0 ? p.img : await bestImage(srcs, p.c)];
        const el = await loadImage(p.cut ? (await cutout(src)).url : src).catch((e) => { if (p.own && src.startsWith('https:')) return null; throw e; });
        if (!el) { missed = true; continue; } // verlinkte Vinted-Bilder darf der Browser nicht weiterverarbeiten
        const w = (p.w / 100) * W, h = (w * el.naturalHeight) / el.naturalWidth;
        cx.save(); cx.translate((p.x / 100) * W, (p.y / 100) * H); cx.rotate((p.r * Math.PI) / 180); if (p.flip) cx.scale(-1, 1);
        cx.drawImage(el, -w / 2, -h / 2, w, h); cx.restore();
      }
      const blob = await new Promise<Blob | null>((ok) => cv.toBlob(ok, 'image/png'));
      if (!blob) throw new Error();
      if (missed) toast('Verlinkte Vinted-Bilder fehlen im Export. Lade dafür einen Screenshot des Teils hoch.');
      const file = new File([blob], `${fit.name}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer:coarse)').matches) await navigator.share({ files: [file] });
      else download(URL.createObjectURL(blob), file.name);
    } catch (e) { if ((e as Error).name !== 'AbortError') toast('Das Bild konnte nicht erstellt werden. Prüf deine Verbindung und versuch es noch mal.'); }
  };
  const total = cost(fit);
  return (
    <section className="editor">
      <div className="head">
        <button className="back" onClick={() => go('/fits')}><ChevronLeft size={20} /> Fits</button>
        <div className="wrap">
          <button className="icon" aria-label="Fit duplizieren" title="Duplizieren" onClick={() => { const n = newFit(fit.pieces.map((p) => ({ ...p, key: uid() }))); go(`/fit/${n}`); toast('Kopie erstellt.'); }}><Copy size={20} /></button>
          <button className="icon" aria-label="Als Bild sichern oder teilen" title="Als Bild sichern" onClick={share}><Download size={20} /></button>
          <button className="icon" aria-label="Fit löschen" title="Löschen" onClick={() => { const before = getState().fits; update((s) => ({ fits: s.fits.filter((f) => f.id !== id) })); go('/fits'); toast(`${fit.name} gelöscht.`, { label: 'Rückgängig', run: () => update(() => ({ fits: before })) }); }}><Trash2 size={20} /></button>
        </div>
      </div>
      <div className="stage">
        <div ref={board} className="board" style={{ background: ground(fit.bg) }} onPointerDown={(e) => { if (ptrs.current.size === 1 && grab.current) { board.current!.setPointerCapture(e.pointerId); ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); pinch(); } else setSel(''); }} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          {ornament(fit.bg)}
          {fit.pieces.map((p) => <div key={p.key} className={`piece ${sel === p.key ? 'sel' : ''}`} style={style(p)} tabIndex={0} role="button" aria-label={`${p.name}, Pfeiltasten verschieben, Plus und Minus ändern die Größe`} onPointerDown={(e) => down(e, p.key)} onFocus={() => setSel(p.key)} onKeyDown={(e) => keys(e, p)}><PieceImg p={p} onChosen={(n, ratio) => change(p.key, (q) => ({ img: n, w: fitWidth(q.c, q.w, ratio) }))} /></div>)}
          {!fit.pieces.length && <p className="hint">Noch leer. Füg Teile hinzu oder lass dir einen Vorschlag machen.</p>}
        </div>
        <div className="tools" role="toolbar" aria-label="Werkzeuge">
          {cur ? <>
            <button className="icon" aria-label="Kleiner" title="Kleiner" onClick={() => change(sel, (p) => ({ w: clamp(p.w / 1.1, 6, 130) }))}><Minus size={20} /></button>
            <button className="icon" aria-label="Größer" title="Größer" onClick={() => change(sel, (p) => ({ w: clamp(p.w * 1.1, 6, 130) }))}><Plus size={20} /></button>
            <button className="icon" aria-label="Drehen" title="Drehen" onClick={() => change(sel, (p) => ({ r: (p.r + 8) % 360 }))}><RotateCw size={20} /></button>
            <button className="icon" aria-label="Spiegeln" title="Spiegeln" onClick={() => change(sel, (p) => ({ flip: !p.flip }))}><FlipHorizontal2 size={20} /></button>
            <button className="icon" aria-label="Nach vorne" title="Nach vorne" onClick={() => layer(cur, true)}><BringToFront size={20} /></button>
            <button className="icon" aria-label="Nach hinten" title="Nach hinten" onClick={() => layer(cur, false)}><SendToBack size={20} /></button>
            <button className={`icon ${cur.cut ? 'on' : ''}`} aria-pressed={cur.cut} aria-label="Hintergrund entfernen" title="Hintergrund entfernen" onClick={() => change(sel, (p) => ({ cut: !p.cut }))}><Scissors size={20} /></button>
            {cur.imgs.length > 1 && <button className="icon" aria-label="Anderes Bild" title="Anderes Bild" onClick={async () => { const n = cur.img >= 0 ? cur.img : await bestImage(srcsOf(cur, []), cur.c); change(sel, () => ({ img: (n + 1) % cur.imgs.length })); }}><ImageIcon size={20} /></button>}
            <button className="icon" aria-label="Entfernen" title="Entfernen" onClick={() => drop(cur)}><Trash2 size={20} /></button>
          </> : BGS.map((c) => <button key={c} className={`swatch ${fit.bg === c ? 'on' : ''}`} style={{ background: ground(c) }} aria-label={`Hintergrund ${BGS.indexOf(c) + 1}${c.endsWith('+') ? ' mit Tribal' : ''}`} aria-pressed={fit.bg === c} onClick={() => save({ bg: c })}>{c.endsWith('+') && <Tribal />}</button>)}
        </div>
      </div>
      <aside>
        <input id="fitname" className="title" aria-label="Name des Fits" value={fit.name} onChange={(e) => save({ name: e.target.value })} />
        <div className="wrap"><button className="btn" onClick={() => setAdd(true)}><Plus size={18} /> Teile hinzufügen</button><button className="btn soft" disabled={busy} onClick={fill}><Shuffle size={18} /> {busy ? 'Suche …' : fit.pieces.length ? 'Ergänzen' : 'Vorschlag'}</button></div>
        <ul className="parts">{fit.pieces.map((p) => { const it = byId.get(p.ref), w = wishOf(p); return (
          <li key={p.key} className={sel === p.key ? 'sel' : ''}><button className="grab" onClick={() => setSel(p.key)}><strong>{p.name}</strong><span>{w ? `Fund${w.url ? ` bei ${siteOf(w.url)}` : ''}` : p.own ? 'Aus deinem Schrank' : p.brand}</span></button>
            {w ? (w.url ? <a href={w.url} target="_blank" rel="noopener noreferrer">{eur(w.price)}</a> : <span>{eur(w.price)}</span>) : p.own ? <span className="own">Hast du</span> : <a href={`#${itemPath(p.ref)}`}>{it ? eur(it.p) : 'Nicht mehr gelistet'}</a>}</li>); })}</ul>
        {!!fit.pieces.length && <p className="sum"><span>{total ? 'Fehlt dir noch' : 'Alles schon in deinem Schrank'}</span>{!!total && <strong>{eur(total)}</strong>}</p>}
      </aside>
      {add && <Picker onClose={() => setAdd(false)} onAdd={(p) => { save({ pieces: [...fit.pieces, p] }); setSel(p.key); setAdd(false); }} count={(c) => fit.pieces.filter((p) => p.c === c).length} />}
    </section>
  );
}
function Picker({ onClose, onAdd, count }: { onClose: () => void; onAdd: (p: Piece) => void; count: (c: Cat) => number }) {
  const { favs, profile } = getState();
  const closet = getState().closet.filter((o) => !o.wish), finds = getState().closet.filter((o) => o.wish);
  const [from, setFrom] = useState<'closet' | 'favs' | 'lib'>(closet.length ? 'closet' : favs.length + finds.length ? 'favs' : 'lib');
  const [cat, setCat] = useState<Cat | ''>('');
  const [q, setQ] = useState('');
  const [mine, setMine] = useState(false);
  const lib = useMemo(() => (from === 'lib' ? search({ ...NO_FILTER, cat, q, mine }, profile).slice(0, 90) : []), [from, cat, q, mine]);
  const words = q.toLowerCase();
  const items = from === 'lib' ? lib : favs.map((f) => byId.get(f.item.id) ?? f.item).filter((i) => (!cat || i.c === cat) && `${i.t} ${brandOf(i)}`.toLowerCase().includes(words) && (!mine || fitsMe(i, profile) === true));
  const own = (from === 'closet' ? closet : from === 'favs' ? finds : []).filter((o) => (!cat || o.c === cat) && `${o.name} ${o.brand}`.toLowerCase().includes(words));
  return (
    <Sheet title="Teil hinzufügen" onClose={onClose} wide>
      <div className="seg" role="group" aria-label="Quelle">{([['closet', 'Schrank'], ['favs', 'Gemerkt'], ['lib', 'Bibliothek']] as const).map(([id, n]) => <button key={id} aria-pressed={from === id} onClick={() => setFrom(id)}>{n}</button>)}</div>
      <input id="pq" type="search" className="field" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Suchen" aria-label="Teile suchen" />
      <div className="scroller"><Chip on={!cat} onClick={() => setCat('')}>Alles</Chip>{CATS.map((c) => <Chip key={c.id} on={cat === c.id} onClick={() => setCat(c.id)}>{c.name}</Chip>)}{from !== 'closet' && <Chip on={mine} onClick={() => setMine(!mine)}>In meiner Größe</Chip>}</div>
      <div className="picks">{own.map((o) => <button key={o.id} onClick={() => onAdd(pieceOwn(o, count(o.c)))}><div className={shotOf(o)}>{o.img ? <img src={o.img} alt="" /> : <span className="noimg">Kein Foto</span>}</div><span>{o.name}</span>{o.wish && <small>{eur(o.price)}, Fund</small>}</button>)}
        {from !== 'closet' && items.map((i) => <button key={i.id} onClick={() => onAdd(pieceFrom(i, count(i.c)))}><div className="shot"><img src={img(i.i[0], 260)} alt="" loading="lazy" /></div><span>{i.t}</span><small>{eur(i.p)}</small></button>)}</div>
      {from === 'closet' && !own.length && <p className="meta">{closet.length ? 'Nichts Passendes im Schrank.' : 'Dein Schrank ist noch leer.'} <a href="#/schrank">Teil eintragen</a></p>}
      {from !== 'closet' && !items.length && !own.length && <p className="meta">Hier ist nichts. Schau in der Bibliothek nach.</p>}
    </Sheet>
  );
}
