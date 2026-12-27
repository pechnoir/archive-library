import { useEffect, useState } from 'react';
import { catalog } from '../catalog';
import { exportState, importState, setProfile, toast, useStore } from '../store';
import { Chip } from '../ui';
import { useSync } from '../sync';
import { toggle } from './Library';
import { BodyForm } from './Measure';
import { SyncBox } from './Sync';
import type { Profile } from '../types';

const ALPHA = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'];
const range = (a: number, b: number, s = 1) => Array.from({ length: Math.floor((b - a) / s) + 1 }, (_, i) => String(a + i * s));
const day = (d?: string) => (d ? new Date(d).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }) : 'noch nie');

export function Me({ at }: { at?: string }) {
  const on = useSync().phase !== 'off';
  useEffect(() => { document.title = 'Ich'; if (at === 'masse') document.getElementById('masse')?.scrollIntoView(); }, [at]);
  const p = useStore((s) => s.profile);
  const [cm, setCm] = useState('');
  const inch = Math.round(+cm / 2.54);
  const pick = (key: 'alpha' | 'bottoms' | 'waist' | 'shoes', all: string[]) =>
    <div className="wrap">{all.map((x) => <Chip key={x} on={p[key].includes(x)} onClick={() => setProfile({ [key]: toggle(p[key], x) } as Partial<Profile>)}>{x}</Chip>)}</div>;
  const measured = inch >= 23 && inch <= 46;
  return (
    <section className="me">
      <SyncBox />
      <h1>Deine Größen</h1>
      <p className="meta">Wähl ruhig mehrere aus, zum Beispiel M und L. Danach reicht in der Bibliothek ein Tipp auf „In meiner Größe“.</p>
      <h3>Oberteile und Jacken</h3>{pick('alpha', ALPHA)}
      <h3>Hosen nach Bundweite (W)</h3>{pick('waist', range(24, 42))}
      <div className="fields one"><label>Bund in cm gemessen<input id="cm" type="number" inputMode="numeric" value={cm} onChange={(e) => setCm(e.target.value)} placeholder="81" /></label>
        {measured && <button className="btn soft" onClick={() => setProfile({ waist: [...new Set([...p.waist, String(inch), String(Math.min(42, inch + 2))])] })}>W{inch} und W{Math.min(42, inch + 2)} übernehmen</button>}</div>
      {measured && <p className="meta">{cm} cm sind etwa W{inch}. Für einen tief sitzenden Baggy Fit nehmen viele ein bis zwei Weiten mehr.</p>}
      <h3>Hosen nach Buchstaben</h3>{pick('bottoms', ALPHA)}
      <h3>Schuhe (EU)</h3>{pick('shoes', range(35, 48))}

      <h2>Vorlieben</h2>
      <h3>Schnitte zeigen</h3>
      <div className="wrap">{([['all', 'Alle'], ['m', 'Menswear und Unisex'], ['w', 'Womenswear und Unisex']] as const).map(([id, n]) => <Chip key={id} on={p.gender === id} onClick={() => setProfile({ gender: id })}>{n}</Chip>)}</div>
      <h3><label htmlFor="budget">Budget pro Teil: {p.budget} €</label></h3>
      <input id="budget" type="range" min={15} max={140} step={5} value={p.budget} onChange={(e) => setProfile({ budget: +e.target.value })} />

      <BodyForm />

      <h2>Sicherung</h2>
      <p className="meta">Eine Datei mit allem, falls mal etwas schiefgeht. Laden ersetzt, was gerade da ist{on ? ', auf allen verbundenen Geräten' : ''}.</p>
      <div className="wrap"><button className="btn soft" onClick={exportState}>Sicherung speichern</button>
        <label className="btn soft">Sicherung laden<input id="restore" className="hide" type="file" accept="application/json,.json" onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = '';
          if (!f) return;
          try { await importState(f); toast('Sicherung geladen.'); } catch { toast('Das ist keine Sicherung aus Archive Library. Es wurde nichts geändert.'); }
        }} /></label></div>

      <h2>Shops</h2>
      <p className="meta">Stand vom {day(catalog.updated)}. Ist ein Shop beim Abgleich nicht erreichbar, bleibt sein letzter Stand.</p>
      <ul className="shops">{catalog.shops.map((s) => <li key={s.id}><a href={`https://${s.host}`} target="_blank" rel="noopener">{s.name}</a><span>{s.city}</span><span>{catalog.items.filter((i) => i.s === s.id).length} Teile</span><span>{day(s.updated)}</span></li>)}</ul>
    </section>
  );
}
