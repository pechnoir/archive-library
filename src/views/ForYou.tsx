import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Plus, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import { STYLES, byId, hasSizes, img, markets } from '../catalog';
import { getState, toast, uid, update, useStore } from '../store';
import { forYou, hunts, nextToRate, reasons } from '../taste';
import { Chip, Empty, Grid, HeartBtn, Price, Sheet, itemPath } from '../ui';
import { toggle } from './Library';
import type { Item, Taste } from '../types';
import { parseShare, safeUrl, siteOf } from '../../scripts/finds.mjs';

const setTaste = (fn: (t: Taste) => Partial<Taste>) => update((s) => ({ taste: { ...s.taste, ...fn(s.taste) } }));
export function ForYou() {
  const state = useStore((s) => s);
  const { taste, profile, searches } = state;
  const picks = useMemo(() => forYou(state), [taste, profile, state.favs, state.fits.length, state.closet]);
  const list = useMemo(() => hunts(state), [taste, state.favs, state.closet]);
  const [cur, setCur] = useState<Item | undefined>(() => nextToRate(state, picks));
  const [sized, setSized] = useState(true);
  const [site, setSite] = useState(0);
  const [adding, setAdding] = useState(false);
  useEffect(() => { document.title = 'Für dich'; }, []);
  // Größe, Budget oder Stile geändert: das gezeigte Teil soll weiter passen
  useEffect(() => { setCur((c) => (c && c.p <= profile.budget ? c : nextToRate(getState(), picks))); }, [profile]);
  const rate = (up: boolean) => {
    if (!cur) return;
    const before = taste, item = cur;
    setTaste((t) => (up ? { up: [item, ...t.up].slice(0, 300) } : { down: [item, ...t.down].slice(0, 300) }));
    setCur(nextToRate(getState(), picks, item.id));
    toast(up ? 'Davon zeige ich dir mehr.' : 'Davon zeige ich dir weniger.', { label: 'Rückgängig', run: () => { update(() => ({ taste: before })); setCur(item); } });
  };
  const waist = [...profile.waist].sort()[Math.floor((profile.waist.length - 1) / 2)];
  const rated = taste.up.length + taste.down.length;
  return (
    <section className="foryou">
      <h1>Für dich</h1>
      <p className="meta">Lernt aus allem, was du bewertest, merkst und trägst. Bis {profile.budget} €{hasSizes(profile) ? ', in deiner Größe.' : '.'} {!hasSizes(profile) && <a href="#/ich">Größen eintragen</a>}</p>
      <div className="scroller" role="group" aria-label="Deine Stile">{STYLES.map((s) => <Chip key={s.id} on={taste.styles.includes(s.id)} onClick={() => setTaste((t) => ({ styles: toggle(t.styles, s.id) }))}>{s.name}</Chip>)}</div>

      <div className="duo">
        {cur ? <div className="rate">
          <a className="shot" href={`#${itemPath(cur.id)}`}><img key={cur.id} src={img(cur.i[0], 720)} alt={cur.t} /></a>
          <HeartBtn item={byId.get(cur.id) ?? cur} />
          <span className="name">{cur.t}</span>
          <div className="rate-line"><Price item={cur} /><span className="meta">{reasons(cur)}</span></div>
          <div className="wrap"><button className="btn soft" onClick={() => rate(false)}><ThumbsDown size={18} /> Nicht mein Ding</button><button className="btn" onClick={() => rate(true)}><ThumbsUp size={18} /> Mehr davon</button></div>
          <p className="meta">{rated ? `${rated} ${rated === 1 ? 'Teil' : 'Teile'} bewertet.` : 'Schon ab etwa zehn Bewertungen wird die Auswahl deutlich genauer.'} {rated > 0 && <button className="link" onClick={() => { const before = taste; setTaste(() => ({ up: [], down: [] })); toast('Bewertungen gelöscht.', { label: 'Rückgängig', run: () => update(() => ({ taste: before })) }); }}>Neu anfangen</button>}</p>
        </div> : <p className="meta">Mit diesem Budget und diesen Größen ist gerade nichts mehr zu bewerten.</p>}

        <div className="hunt">
          <h2>Gebraucht jagen</h2>
          <p className="meta">Suchen nach deinem Geschmack{markets('', 0)[site].name === 'Sellpy' ? '' : ` bis ${profile.budget} €`}. Speicher eine Suche dort, dann bekommst du neue Teile gemeldet.</p>
          <div className="seg" role="group" aria-label="Plattform">{markets('', 0).map((m, n) => <button key={m.name} aria-pressed={site === n} onClick={() => setSite(n)}>{m.name}</button>)}</div>
          <div className="wrap">{list.map((h) => <a key={h.q} className="chip" href={markets(h.pants && sized && waist ? `${h.q} W${waist}` : h.q, profile.budget)[site].url} target="_blank" rel="noopener noreferrer">{h.name} <ArrowUpRight size={14} /></a>)}
            {waist && <Chip on={sized} onClick={() => setSized(!sized)}>Hosen in W{waist}</Chip>}</div>
          <h3>Deine eigenen Suchen</h3>
          <div className="wrap">{searches.map((x) => <span key={x.id} className="chip saved"><a href={x.url} target="_blank" rel="noopener noreferrer">{x.name} <ArrowUpRight size={14} /></a><button aria-label={`${x.name} entfernen`} onClick={() => { update((s) => ({ searches: s.searches.filter((y) => y.id !== x.id) })); toast('Suche entfernt.', { label: 'Rückgängig', run: () => update((s) => ({ searches: [...s.searches, x] })) }); }}><X size={15} /></button></span>)}
            <button className="chip" onClick={() => setAdding(true)}><Plus size={15} /> Suche hinzufügen</button></div>
        </div>
      </div>

      <div className="head picks-head"><h2>Deine Auswahl</h2><span className="meta">{picks.length} Teile</span></div>
      {picks.length ? <Grid items={picks} /> : <Empty title="Noch keine Treffer"><p>Wähl oben mindestens einen Stil oder erhöhe dein Budget unter „Ich“.</p></Empty>}
      {adding && <SearchForm onClose={() => setAdding(false)} />}
    </section>
  );
}
function SearchForm({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const link = parseShare(url).url;
  const save = () => {
    if (!safeUrl(link)) return toast('Füg den ganzen Link ein, er fängt mit https:// an.');
    update((s) => ({ searches: [...s.searches, { id: uid(), name: name.trim() || siteOf(link), url: link }] }));
    onClose();
  };
  return (
    <Sheet title="Eigene Suche" onClose={onClose} foot={<button className="btn" onClick={save}>Speichern</button>}>
      <p className="meta">Stell auf Vinted, Kleinanzeigen oder Sellpy alles genau ein, auch deine Größe. Kopier dann den Link der Seite hierher.</p>
      <div className="fields single"><label>Link<input id="s-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.vinted.de/catalog?…" autoCapitalize="off" /></label>
        <label>Name<input id="s-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Lederjacken in L" /></label></div>
    </Sheet>
  );
}
