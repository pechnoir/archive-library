import { useMemo } from 'react';
import { Layers } from 'lucide-react';
import { eur } from '../catalog';
import { useStore } from '../store';
import { shotOf } from '../ui';
import { worth, type Thing } from '../worth';
import type { Own } from '../types';

const Thumbs = ({ list }: { list: Own[] }) => <div className="thumbs">{list.slice(0, 8).map((o) => <figure key={o.id}><div className={shotOf(o)}>{o.img ? <img src={o.img} alt="" loading="lazy" /> : null}</div><figcaption>{o.name}</figcaption></figure>)}</div>;

/** Lohnt sich das Teil für deinen Schrank? */
export function WorthIt({ thing, onFit }: { thing: Thing; onFit?: (list: Own[]) => void }) {
  const closet = useStore((s) => s.closet);
  const w = useMemo(() => worth(thing, closet), [thing.id, thing.c, thing.price, thing.colors[0], closet]);
  const count = closet.filter((o) => !o.wish).length;
  if (count < 3) return <div className="panel"><h2>Lohnt sich das?</h2><p className="meta">Trag mindestens drei Teile in deinen <a href="#/schrank">Schrank</a> ein, dann siehst du hier, was dazu passt.</p></div>;
  const one = w.with.filter((o, n, all) => all.findIndex((x) => x.c === o.c) === n);
  return (
    <div className="panel">
      <h2>Lohnt sich das?</h2>
      <p className={`verdict ${w.verdict}`}>{w.text}</p>
      <ul className="facts">
        <li><b>{w.with.length} von {w.rest}</b><span>deiner anderen Teile passen dazu</span></li>
        <li><b>{w.fits}</b><span>{w.fits === 1 ? 'neuer Grund-Fit' : 'neue Grund-Fits'}</span></li>
        {thing.price > 0 && w.fits > 0 && <li><b>{eur(thing.price / w.fits)}</b><span>pro Fit</span></li>}
      </ul>
      {w.with.length > 0 && <Thumbs list={w.with} />}
      {w.twins.length > 0 && <><h3>Hast du schon ähnlich</h3><Thumbs list={w.twins} /></>}
      {onFit && one.length > 0 && <button className="btn soft" onClick={() => onFit(one.filter((o) => !(o.c === 'hoodies' && one.some((x) => x.c === 'tops')) && !(o.c === 'skirts' && one.some((x) => x.c === 'pants'))))}><Layers size={18} /> Mit meinen Teilen anprobieren</button>}
    </div>
  );
}
