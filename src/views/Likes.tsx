import { useRef, useState, type ClipboardEvent } from 'react';
import { ArrowUpRight, ClipboardPaste } from 'lucide-react';
import { CATS, COLORS, eur, mySizes } from '../catalog';
import { getState, toast, update, useStore } from '../store';
import { Chip, Sheet } from '../ui';
import { thingOf, worth, type Worth } from '../worth';
import { normSize } from '../../scripts/normalize.mjs';
import { guess, readLikes, vintedItem, type Like } from '../../scripts/vinted.mjs';
import type { Cat, Own, Profile } from '../types';

export const LIKES = 'https://www.vinted.de/member/items/favourite_list';
export const isLike = (o: Own) => o.id.startsWith('v~');

/** Neue Likes anlegen, bekannte auffrischen. Eigene Angaben (Art, Farbe) bleiben. */
export function addLikes(list: Like[]): { fresh: number; known: number; sold: number } {
  const open = list.filter((l) => !l.sold);
  const closet = [...getState().closet];
  const byVid = new Map(closet.map((o, n) => [vintedItem(o.url ?? '')?.vid ?? '', n]));
  const now = Date.now(), add: Own[] = [];
  let known = 0;
  open.forEach((l, n) => {
    const at = byVid.get(l.vid);
    if (at !== undefined) {
      known++;
      const o = closet[at];
      if (o.wish) closet[at] = { ...o, price: l.price || o.price, size: o.size || l.size, brand: o.brand || l.brand, img: !o.img || (l.img && o.img.startsWith('https:')) ? l.img || o.img : o.img };
      return;
    }
    const g = guess(l.name);
    add.push({ id: 'v~' + l.vid, name: l.name || 'Vinted-Teil', c: (g.c || 'tops') as Cat, ...(!g.c && { open: true }), brand: l.brand, size: l.size, color: g.color, price: l.price, img: l.img, added: now - n, wish: true, url: l.url });
  });
  if (add.length || known) update(() => ({ closet: [...add, ...closet] }));
  return { fresh: add.length, known, sold: list.length - open.length };
}
export function LikesSheet({ onClose }: { onClose: () => void }) {
  const [bad, setBad] = useState('');
  const field = useRef<HTMLTextAreaElement>(null);
  const take = (html: string, text: string) => {
    const list = readLikes(new DOMParser().parseFromString(html, 'text/html'), text);
    if (!list.length) return setBad(html || text ? 'Darin stecken keine Vinted-Artikel. Kopier die ganze Seite mit deinen Favoriten, nicht nur ihre Adresse.' : 'Die Zwischenablage ist leer. Kopier zuerst die Favoritenseite.');
    const r = addLikes(list);
    toast([r.fresh ? `${r.fresh} ${r.fresh === 1 ? 'Like' : 'Likes'} geholt.` : 'Keine neuen Likes.', r.known ? `${r.known} waren schon da.` : '', r.sold ? `${r.sold} verkaufte ausgelassen.` : ''].filter(Boolean).join(' '));
    onClose();
  };
  const onPaste = (e: ClipboardEvent) => { e.preventDefault(); take(e.clipboardData.getData('text/html'), e.clipboardData.getData('text/plain')); };
  const read = async () => {
    try {
      const i = (await navigator.clipboard.read())[0];
      const get = async (t: string) => (i?.types.includes(t) ? (await i.getType(t)).text() : '');
      take(await get('text/html'), await get('text/plain'));
    } catch { field.current?.focus(); setBad('Der Browser gibt die Zwischenablage nicht frei. Klick ins Feld und füg dort ein.'); }
  };
  const key = /Mac/.test(navigator.platform) ? '⌘' : 'Strg +';
  return (
    <Sheet title="Vinted-Likes holen" onClose={onClose}>
      <p className="meta">Am besten am Computer. Mit dem Abgleich landen die Likes danach auch auf deinem Handy.</p>
      <ol className="steps">
        <li><a href={LIKES} target="_blank" rel="noopener noreferrer">Deine Vinted-Favoriten öffnen</a> und anmelden, falls nötig.</li>
        <li>Einmal ganz nach unten scrollen, damit alle Teile geladen sind.</li>
        <li>Alles markieren mit <strong>{key} A</strong> und kopieren mit <strong>{key} C</strong>.</li>
        <li>Hier einfügen:</li>
      </ol>
      <button className="btn wide" onClick={read}><ClipboardPaste size={18} /> Likes einfügen</button>
      <label className="pastebox">Oder hier hineinklicken und {key} V drücken<textarea id="likes-in" ref={field} rows={2} value="" onChange={() => {}} onPaste={onPaste} /></label>
      {bad && <p className="status no" role="alert">{bad}</p>}
      <p className="meta">Dein Passwort bleibt bei Vinted. Die App liest nur Name, Marke, Größe, Preis, Bild und Link aus dem, was du einfügst.</p>
    </Sheet>
  );
}

export interface Rated { o: Own; w: Worth; size: boolean | null; rank: number }
const sizeOk = (o: Own, p: Profile): boolean | null => {
  if (o.open) return null;
  const mine = mySizes(o.c, p), z = (normSize(o.size.split('|')[0], o.c, 'eu', p.gender) as string[]);
  if (z.includes('OS')) return true;
  if (!mine.length || !z.length || (o.c === 'pants' && !z.some((a) => mine.some((b) => /^W\d/.test(a) === /^W\d/.test(b))))) return null;
  return z.some((a) => mine.includes(a));
};
/** Wie gut passt der Fund in den Schrank? Passende Teile, neue Fits, nicht doppelt, richtige Größe. */
export function rate(finds: Own[], closet: Own[], p: Profile): Rated[] {
  return finds.map((o) => {
    const w = worth(thingOf(o), closet), size = sizeOk(o, p);
    const rank = (w.rest ? w.with.length / w.rest : 0) + Math.min(w.fits, 8) / 8 + w.close * 0.5 - Math.min(w.twins.length, 3) * 0.25 - (size === false ? 1 : 0) - (o.color ? 0 : 0.4) - (o.open ? 0.6 : 0);
    return { o, w, size, rank };
  });
}
/** Fehlende Art und Farbe nacheinander antippen */
export function Complete({ list, onClose }: { list: Own[]; onClose: () => void }) {
  const [todo] = useState(() => list.map((o) => o.id));
  const [n, setN] = useState(0);
  const o = useStore((s) => s.closet.find((x) => x.id === todo[n]));
  const set = (p: Partial<Own>) => update((s) => ({ closet: s.closet.map((x) => (x.id === todo[n] ? { ...x, ...p } : x)) }));
  const next = () => (n + 1 < todo.length ? setN(n + 1) : onClose());
  if (!o) return null;
  return (
    <Sheet title={`Teil ${n + 1} von ${todo.length}`} onClose={onClose} foot={<button className="btn soft" onClick={next}>{n + 1 < todo.length ? 'Überspringen' : 'Fertig'}</button>}>
      <div className="complete">{o.img && <img src={o.img} alt="" referrerPolicy="no-referrer" />}<div><strong>{o.name}</strong><p className="meta">{[o.brand, o.size, o.price ? eur(o.price) : ''].filter(Boolean).join(', ')}</p>{o.url && <a className="chip" href={o.url} target="_blank" rel="noopener noreferrer">Ansehen <ArrowUpRight size={14} /></a>}</div></div>
      <h3>Was ist es?</h3>
      <div className="wrap">{CATS.map((c) => <Chip key={c.id} on={!o.open && o.c === c.id} onClick={() => { set({ c: c.id, open: undefined }); if (o.color) next(); }}>{c.name}</Chip>)}</div>
      <h3>Welche Farbe überwiegt?</h3>
      <div className="wrap">{Object.entries(COLORS).map(([id, [name, hex]]) => <Chip key={id} on={o.color === id} onClick={() => { set({ color: id }); if (!o.open) next(); }}><i className="dot" style={{ background: hex }} />{name}</Chip>)}</div>
    </Sheet>
  );
}
