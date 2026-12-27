import { sizeLabel } from '../catalog';
import { PANTS, TOPS, compare, hasBody, type Field } from '../measures';
import { setProfile, useStore } from '../store';
import type { Item } from '../types';

const cm = (n: number) => n.toLocaleString('de-DE');
/** Maßvergleich mit deinem Lieblingsteil */
export function MeasureUp({ item }: { item: Item }) {
  const body = useStore((s) => s.profile.body) ?? {};
  if (!item.m) return null;
  const what = item.c === 'pants' ? 'deiner Lieblingshose' : 'deinem Lieblingsoberteil';
  if (!hasBody(item.c, body)) return <div className="panel"><h2>Maße statt Größen</h2><p className="meta">Für dieses Teil gibt es echte Maße. <a href="#/ich/masse">Miss {item.c === 'pants' ? 'deine Lieblingshose' : 'dein Lieblingsoberteil'}</a>, dann siehst du hier, welche Größe am nächsten dran ist.</p></div>;
  const far = (m: { off: number }) => m.off > 1.8;
  const all = compare(item, body), best = all.find((m) => m.stock) ?? all[0];
  if (!best) return null;
  return (
    <div className="panel">
      <h2>Maße statt Größen</h2>
      <p className={`verdict ${best.ok ? 'yes' : far(best) ? 'no' : 'maybe'}`}>{far(best) ? `Deutlich anders geschnitten als ${item.c === 'pants' ? 'deine Lieblingshose' : 'dein Lieblingsoberteil'}. Am ehesten ${sizeLabel(best.size)}` : `${sizeLabel(best.size)} ist am nächsten an ${what}`}{best.stock ? '.' : ', aber ausverkauft.'}</p>
      {all[0] !== best && !far(all[0]) && <p className="meta">Noch näher dran wäre {sizeLabel(all[0].size)}, die Größe ist gerade weg.</p>}
      <table className="cm"><thead><tr><th>cm, liegend</th><th>Deins</th><th>{sizeLabel(best.size)}</th><th>Unterschied</th></tr></thead>
        <tbody>{best.lines.map((l) => <tr key={l.name} className={l.ok ? '' : 'off'}><th>{l.name}</th><td>{cm(l.mine)}</td><td>{cm(l.its)}</td><td>{l.diff === 0 ? 'gleich' : `${l.diff > 0 ? '+' : '−'}${cm(Math.abs(l.diff))}`}</td></tr>)}</tbody></table>
      <p className="meta">Aus der Maßtabelle vom Shop umgerechnet. 1 bis 3 cm Abweichung sind normal.</p>
    </div>
  );
}
export function BodyForm() {
  const body = useStore((s) => s.profile.body) ?? {};
  const field = ([name, k]: readonly [string, Field]) => <label key={k}>{name}<input id={`m-${k}`} type="number" inputMode="decimal" min={0} step={0.5} value={body[k] ?? ''} placeholder={{ waist: '41', thigh: '34', hem: '27', length: '108', chest: '60', topLength: '68' }[k]}
    onChange={(e) => { const v = +e.target.value; setProfile({ body: { ...body, [k]: v > 0 ? v : undefined } }); }} /></label>;
  return (
    <>
      <h2 id="masse">Deine Lieblingsteile in cm</h2>
      <p className="meta">Leg das Teil flach hin und miss einmal quer, nicht doppelt nehmen. Teile mit Maßtabelle vergleicht die App dann damit, und in der Bibliothek gibt es den Filter „Wie meine Lieblingsteile“.</p>
      <h3>Lieblingshose</h3><div className="fields">{PANTS.map(field)}</div>
      <h3>Lieblingsoberteil</h3><div className="fields">{TOPS.map(field)}</div>
    </>
  );
}
