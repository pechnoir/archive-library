import { useMemo, useState } from 'react';
import { Heart, Plus, Trash2 } from 'lucide-react';
import { CATS, byId, eur, fits, hasSizes } from '../catalog';
import { getState, toast, update, useStore } from '../store';
import { Chip, Empty, Grid, go, shotOf } from '../ui';
import { OwnForm, blank } from './Closet';
import { Complete, LikesSheet, isLike, rate } from './Likes';
import type { Cat, Own } from '../types';
import { parseShare, siteOf } from '../../scripts/finds.mjs';

const Tabs = ({ finds }: { finds: boolean }) => <nav className="seg" aria-label="Gemerkt">{([['/gemerkt', 'Bibliothek', !finds], ['/gemerkt/funde', 'Funde', finds]] as const).map(([p, n, on]) => <a key={p} href={`#${p}`} aria-current={on ? 'page' : undefined}>{n}</a>)}</nav>;
export function Favs({ view }: { view: string }) {
  return view ? <Finds shared={view === 'neu'} /> : <Saved />;
}
/** Aus „Teilen → Archive“ (Android) übernommener Text */
const incoming = () => { const q = new URLSearchParams(location.search); return ['title', 'text', 'url'].map((k) => q.get(k) ?? '').join(' ').trim(); };
const newFind = (text = ''): Own => { const p = parseShare(text); return { ...blank(), wish: true, url: p.url, name: p.name }; };
function Finds({ shared }: { shared: boolean }) {
  const all = useStore((s) => s.closet);
  const profile = useStore((s) => s.profile);
  const [edit, setEdit] = useState<Own | null>(() => (shared ? newFind(incoming()) : null));
  const [likes, setLikes] = useState(false);
  const [asking, setAsking] = useState<Own[] | null>(null);
  const [sort, setSort] = useState<'fit' | 'new' | 'cheap'>('fit');
  const [cat, setCat] = useState<Cat | ''>('');
  const [mine, setMine] = useState(false);
  const owned = useMemo(() => all.filter((o) => !o.wish), [all]);
  const list = useMemo(() => rate(all.filter((o) => o.wish), owned, profile), [all, owned, profile]);
  const enough = owned.length >= 3;
  const by = enough ? sort : sort === 'fit' ? 'new' : sort;
  const shown = useMemo(() => list.filter((r) => (!cat || r.o.c === cat) && (!mine || r.size === true))
    .sort((a, b) => (by === 'fit' ? b.rank - a.rank : by === 'cheap' ? (a.o.price || 1e9) - (b.o.price || 1e9) : b.o.added - a.o.added)), [list, by, cat, mine]);
  const gaps = list.map((r) => r.o).filter((o) => isLike(o) && (o.open || !o.color));
  const close = () => { setEdit(null); if (shared) history.replaceState(null, '', `${location.pathname}#/gemerkt/funde`); };
  const clear = () => {
    const before = all;
    const gone = new Set(all.filter((o) => o.wish && isLike(o)).map((o) => o.id));
    const fitsBefore = getState().fits;
    update((s) => ({ closet: s.closet.filter((o) => !gone.has(o.id)), fits: s.fits.map((f) => ({ ...f, pieces: f.pieces.filter((p) => !(p.own && gone.has(p.ref))) })) }));
    toast(`${gone.size} Vinted-Likes entfernt.`, { label: 'Rückgängig', run: () => update(() => ({ closet: before, fits: fitsBefore })) });
  };
  const vinted = <button className="btn soft" onClick={() => setLikes(true)}><Heart size={18} /> Vinted-Likes holen</button>;
  return (
    <section>
      <div className="head"><h1>Gemerkt</h1><div className="wrap">{list.length > 0 && vinted}<button className="btn" onClick={() => setEdit(newFind())}><Plus size={18} /> Fund speichern</button></div></div>
      <Tabs finds />
      {list.length ? <>
        <p className="meta">{list.length} {list.length === 1 ? 'Fund' : 'Funde'}, zusammen {eur(list.reduce((s, r) => s + r.o.price, 0))}. In Fits findest du sie unter „Gemerkt“.</p>
        {!enough && <p className="status no">Trag mindestens drei Teile in deinen <a href="#/schrank">Schrank</a> ein, dann sortiert die App deine Funde danach, was am besten dazu passt.</p>}
        <div className="scroller">
          {enough && <Chip on={by === 'fit'} onClick={() => setSort('fit')}>Passt zum Schrank</Chip>}<Chip on={by === 'new'} onClick={() => setSort('new')}>Neueste</Chip><Chip on={by === 'cheap'} onClick={() => setSort('cheap')}>Günstigste</Chip>
          {hasSizes(profile) && <Chip on={mine} onClick={() => setMine(!mine)}>In meiner Größe</Chip>}
          {CATS.filter((c) => list.some((r) => r.o.c === c.id)).map((c) => <Chip key={c.id} on={cat === c.id} onClick={() => setCat(cat === c.id ? '' : c.id)}>{c.name}</Chip>)}
        </div>
        {gaps.length > 0 && <p className="meta gaps">Bei {gaps.length} {gaps.length === 1 ? 'Like fehlt' : 'Likes fehlen'} Farbe oder Art. <button className="link" onClick={() => setAsking(gaps)}>Kurz antippen</button>, dann stimmt die Reihenfolge besser.</p>}
        {!shown.length && <p className="meta">Mit diesen Filtern bleibt nichts übrig.</p>}
        <div className="grid">{shown.map(({ o, w, size }) => (
          <button key={o.id} className="card" onClick={() => setEdit(o)}>
            <div className={shotOf(o)}>{o.img ? <img src={o.img} alt="" loading="lazy" referrerPolicy="no-referrer" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /> : <span className="noimg">Kein Bild</span>}{o.url && <span className="tag">{siteOf(o.url)}</span>}</div>
            <span className="brand">{[o.brand, o.size].filter(Boolean).join(', ') || 'Fund'}</span><span className="name">{o.name}</span><span className="price">{o.price ? eur(o.price) : 'Preis offen'}</span>
            {enough && <span className={`match ${w.verdict}`}>{o.open ? 'Art fehlt noch' : `Passt zu ${w.with.length} von ${w.rest}${w.fits ? `, ${w.fits} ${w.fits === 1 ? 'Fit' : 'Fits'}` : ''}`}</span>}
            {size === false ? <span className="match no">Nicht deine Größe</span> : enough && w.twins.length > 0 && <span className="match no">Ähnlich schon im Schrank</span>}
          </button>))}</div>
        {list.some((r) => isLike(r.o)) && <button className="btn soft clear-likes" onClick={clear}><Trash2 size={18} /> Alle Vinted-Likes entfernen</button>}
      </> : <Empty title="Noch keine Funde"><p>Hol deine Vinted-Likes her, dann siehst du, welche am besten zu deinem Schrank passen. Oder speicher einzelne Teile mit Link und Screenshot.</p><div className="wrap mid">{vinted}</div></Empty>}
      {likes && <LikesSheet onClose={() => setLikes(false)} />}
      {asking && <Complete list={asking} onClose={() => setAsking(null)} />}
      {edit && <OwnForm key={edit.id} own={edit} known={all.some((c) => c.id === edit.id)} onClose={close} />}
    </section>
  );
}
function Saved() {
  const favs = useStore((s) => s.favs);
  const profile = useStore((s) => s.profile);
  const [mine, setMine] = useState(false);
  // Frische Daten bevorzugen, sonst den Schnappschuss
  const items = useMemo(() => favs.map((f) => byId.get(f.item.id) ?? f.item).filter((i) => !mine || fits(i, profile) === true), [favs, mine, profile]);
  const drops = favs.filter((f) => { const n = byId.get(f.item.id); return n && n.p < f.item.p - 1; });
  if (!favs.length) return <section><h1>Gemerkt</h1><Tabs finds={false} /><Empty title="Noch nichts gemerkt"><p>Tippe auf das Herz an einem Teil. Fällt später der Preis, siehst du es hier.</p><button className="btn" onClick={() => go('/')}>Zur Bibliothek</button></Empty></section>;
  return (
    <section>
      <div className="head"><h1>Gemerkt</h1><Chip on={mine} onClick={() => setMine(!mine)}>In meiner Größe</Chip></div>
      <Tabs finds={false} />
      <p className="meta">{favs.length} Teile, zusammen {eur(items.reduce((s, i) => s + i.p, 0))}</p>
      {drops.map((f) => <a key={f.item.id} className="drop" href={`#/teil/${encodeURIComponent(f.item.id)}`}><strong>{f.item.t}</strong> ist von {eur(f.item.p)} auf {eur(byId.get(f.item.id)!.p)} gefallen</a>)}
      <Grid items={items} isGone={(i) => !byId.has(i.id)} />
    </section>
  );
}
