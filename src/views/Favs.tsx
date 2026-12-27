import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { byId, eur, fits } from '../catalog';
import { useStore } from '../store';
import { Chip, Empty, Grid, go, shotOf } from '../ui';
import { OwnForm, blank } from './Closet';
import type { Own } from '../types';
import { parseShare, siteOf } from '../../scripts/finds.mjs';

const Tabs = ({ finds }: { finds: boolean }) => <nav className="seg" aria-label="Gemerkt">{([['/gemerkt', 'Bibliothek', !finds], ['/gemerkt/funde', 'Funde', finds]] as const).map(([p, n, on]) => <a key={p} href={`#${p}`} aria-current={on ? 'page' : undefined}>{n}</a>)}</nav>;
export function Favs({ view }: { view: string }) {
  return view ? <Finds shared={view === 'neu'} /> : <Saved />;
}
/** Aus „Teilen → Archive“ (Android) übernommener Text */
const incoming = () => { const q = new URLSearchParams(location.search); return ['title', 'text', 'url'].map((k) => q.get(k) ?? '').join(' ').trim(); };
const newFind = (text = ''): Own => { const p = parseShare(text); return { ...blank(), wish: true, url: p.url, name: p.name }; };
function Finds({ shared }: { shared: boolean }) {
  const closet = useStore((s) => s.closet);
  const list = useMemo(() => closet.filter((o) => o.wish), [closet]);
  const [edit, setEdit] = useState<Own | null>(() => (shared ? newFind(incoming()) : null));
  const close = () => { setEdit(null); if (shared) history.replaceState(null, '', `${location.pathname}#/gemerkt/funde`); };
  return (
    <section>
      <div className="head"><h1>Gemerkt</h1><button className="btn" onClick={() => setEdit(newFind())}><Plus size={18} /> Fund speichern</button></div>
      <Tabs finds />
      {list.length ? <>
        <p className="meta">{list.length} {list.length === 1 ? 'Fund' : 'Funde'}, zusammen {eur(list.reduce((s, o) => s + o.price, 0))}. In Fits findest du sie unter „Gemerkt“.</p>
        <div className="grid">{list.map((o) => (
          <button key={o.id} className="card" onClick={() => setEdit(o)}>
            <div className={shotOf(o)}>{o.img ? <img src={o.img} alt="" loading="lazy" /> : <span className="noimg">Kein Bild</span>}{o.url && <span className="tag">{siteOf(o.url)}</span>}</div>
            <span className="brand">{[o.brand, o.size].filter(Boolean).join(', ') || 'Fund'}</span><span className="name">{o.name}</span><span className="price">{o.price ? eur(o.price) : 'Preis offen'}</span>
          </button>))}</div>
      </> : <Empty title="Noch keine Funde"><p>Etwas auf Vinted, Kleinanzeigen oder Sellpy entdeckt? Füg den Link und einen Screenshot ein, dann kannst du damit Fits bauen, bevor du kaufst.</p></Empty>}
      {edit && <OwnForm key={edit.id} own={edit} known={closet.some((c) => c.id === edit.id)} onClose={close} />}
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
