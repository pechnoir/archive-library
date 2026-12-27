import { useMemo, useState } from 'react';
import { byId, eur, fits } from '../catalog';
import { useStore } from '../store';
import { Chip, Empty, Grid, go } from '../ui';

export function Favs() {
  const favs = useStore((s) => s.favs);
  const profile = useStore((s) => s.profile);
  const [mine, setMine] = useState(false);
  // Frische Daten bevorzugen, sonst den Schnappschuss
  const items = useMemo(() => favs.map((f) => byId.get(f.item.id) ?? f.item).filter((i) => !mine || fits(i, profile) === true), [favs, mine, profile]);
  const drops = favs.filter((f) => { const n = byId.get(f.item.id); return n && n.p < f.item.p - 1; });
  if (!favs.length) return <Empty title="Noch nichts gemerkt"><p>Tippe auf das Herz an einem Teil. Fällt später der Preis, siehst du es hier.</p><button className="btn" onClick={() => go('/')}>Zur Bibliothek</button></Empty>;
  return (
    <section>
      <div className="head"><h1>Gemerkt</h1><Chip on={mine} onClick={() => setMine(!mine)}>In meiner Größe</Chip></div>
      <p className="meta">{favs.length} Teile, zusammen {eur(items.reduce((s, i) => s + i.p, 0))}</p>
      {drops.map((f) => <a key={f.item.id} className="drop" href={`#/teil/${encodeURIComponent(f.item.id)}`}><strong>{f.item.t}</strong> ist von {eur(f.item.p)} auf {eur(byId.get(f.item.id)!.p)} gefallen</a>)}
      <Grid items={items} isGone={(i) => !byId.has(i.id)} />
    </section>
  );
}
