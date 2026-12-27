import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Heart, X } from 'lucide-react';
import { brandOf, eur, fits, img, legs, shopOf } from './catalog';
import { toggleFav, useStore } from './store';
import type { Item, Own } from './types';
import { SIDE, STAMP } from './tribal';

export const go = (path: string) => { location.hash = path; };
/** Freigestellte Teile liegen ohne helle Kachel auf dem Hintergrund */
export const shotOf = (o: Own) => (o.cut === 'auto' ? 'shot clear' : 'shot');
export const itemPath = (id: string) => `/teil/${encodeURIComponent(id)}`;

export function HeartBtn({ item, big }: { item: Item; big?: boolean }) {
  const on = useStore((s) => s.favs.some((f) => f.item.id === item.id));
  return (
    <button className={`heart ${on ? 'on' : ''} ${big ? 'big' : ''}`} aria-pressed={on} aria-label={on ? 'Nicht mehr merken' : 'Merken'}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleFav(item); }}>
      <Heart size={big ? 22 : 18} fill={on ? 'currentColor' : 'none'} />
    </button>
  );
}
export function Price({ item, ref: base }: { item: Item; ref?: number }) {
  const cut = base ? Math.round((1 - item.p / base) * 100) : 0;
  return <span className="price">{eur(item.p)}{item.w && !base && <s>{eur(item.w)}</s>}{cut > 0 && <em>{cut} % günstiger</em>}</span>;
}
const megaTag = (i: Item) => { const l = i.v === 'm' ? legs(i) : null; return l && l.hem >= 60 ? `Saum ${l.hem} cm` : 'Mega Baggy'; };
export function Card({ item, base, gone }: { item: Item; base?: number; gone?: boolean }) {
  const profile = useStore((s) => s.profile);
  const fit = fits(item, profile);
  const [broken, setBroken] = useState(false);
  return (
    <a className="card" href={`#${itemPath(item.id)}`}>
      <div className="shot">
        {broken ? <span className="noimg">Bild nicht verfügbar</span>
          : <img src={img(item.i[0], 480)} srcSet={`${img(item.i[0], 320)} 320w, ${img(item.i[0], 640)} 640w`} sizes="(max-width:700px) 46vw, 260px" alt={item.t} loading="lazy" decoding="async" onError={() => setBroken(true)} />}
        <HeartBtn item={item} />
        {gone ? <span className="tag">Nicht mehr gelistet</span> : fit === true && !item.z.includes('OS') ? <span className="tag ok">Deine Größe</span>   : item.v ? <span className="tag">{megaTag(item)}</span> : shopOf(item).used ? <span className="tag">Einzelstück</span> : null}
      </div>
      <span className="brand">{brandOf(item)}</span>
      <span className="name">{item.t}</span>
      <Price item={item} ref={base} />
    </a>
  );
}
export function Row({ items, base }: { items: Item[]; base?: number }) {
  return <div className="row">{items.map((i) => <Card key={i.id} item={i} base={base} />)}</div>;
}
export function Chip({ on, onClick, children, label }: { on?: boolean; onClick: () => void; children: ReactNode; label?: string }) {
  return <button className={`chip ${on ? 'on' : ''}`} aria-pressed={!!on} aria-label={label} onClick={onClick}>{children}</button>;
}
export function Sheet({ title, onClose, children, foot, wide }: { title: string; onClose: () => void; children: ReactNode; foot?: ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const el = box.current!;
    el.showModal();
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; el.close(); };
  }, []);
  return (
    <dialog ref={box} className={`sheet ${wide ? 'wide' : ''}`} aria-label={title}
      onCancel={(e) => { e.preventDefault(); close.current(); }} onClick={(e) => { if (e.target === box.current) onClose(); }}>
      <div className="sheet-in">
        <header><h2>{title}</h2><button className="icon" aria-label="Schließen" onClick={onClose}><X size={20} /></button></header>
        <div className="sheet-body">{children}</div>
        {foot && <footer>{foot}</footer>}
      </div>
    </dialog>
  );
}
/** Ornament: „stamp“ quer und symmetrisch, „side“ hochkant */
export function Tribal({ kind = 'stamp', className = '' }: { kind?: 'stamp' | 'side'; className?: string }) {
  return kind === 'side'
    ? <svg className={`tribal side ${className}`} viewBox="-20 0 170 720" aria-hidden="true"><path d={SIDE} /></svg>
    : <svg className={`tribal stamp ${className}`} viewBox="-504 -108 1008 198" aria-hidden="true"><path d={STAMP} /><path transform="scale(-1 1)" d={STAMP} /></svg>;
}
export function Empty({ title, children }: { title: string; children: ReactNode }) {
  return <div className="empty"><Tribal /><h2>{title}</h2>{children}</div>;
}
/** Zeigt lange Listen häppchenweise */
export function Grid({ items, base, isGone }: { items: Item[]; base?: number; isGone?: (i: Item) => boolean }) {
  const [n, setN] = useState(40);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => setN(40), [items]);
  useEffect(() => {
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) setN((x) => x + 40); }, { rootMargin: '900px' });
    io.observe(end.current!);
    return () => io.disconnect();
  }, [items, n]);
  return <><div className="grid">{items.slice(0, n).map((i) => <Card key={i.id} item={i} base={base} gone={isGone?.(i)} />)}</div><div ref={end} className={n < items.length ? 'sentinel' : ''} /></>;
}
