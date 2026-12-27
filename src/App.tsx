import { useEffect, useState } from 'react';
import { Heart, Layers, Search, Shirt, Sparkles, UserRound } from 'lucide-react';
import { loadCatalog } from './catalog';
import { useStore, useToast } from './store';
import { Library } from './views/Library';
import { Product } from './views/Product';
import { FitEditor, Fits } from './views/Fits';
import { Closet } from './views/Closet';
import { Favs } from './views/Favs';
import { ForYou } from './views/ForYou';
import { Me } from './views/Me';
import { Scene } from './views/Scene';
import { Taobao } from './views/Taobao';
import { Pair } from './views/Sync';

const TABS = [
  ['', 'Bibliothek', Search], ['fuerdich', 'Für dich', Sparkles], ['fits', 'Fits', Layers], ['schrank', 'Schrank', Shirt], ['gemerkt', 'Gemerkt', Heart], ['ich', 'Ich', UserRound],
] as const;
const read = () => { const [a = '', b = ''] = location.hash.replace(/^#\/?/, '').split('/'); return { page: a, id: decodeURIComponent(b) }; };
const scrolls = new Map<string, number>();

export function App() {
  const [route, setRoute] = useState(read);
  const [ready, setReady] = useState<'load' | 'ok' | 'fail'>('load');
  const favs = useStore((s) => s.favs.length);
  const note = useToast();
  const start = () => { setReady('load'); loadCatalog().then(() => setReady('ok'), () => setReady('fail')); };
  useEffect(start, []);
  useEffect(() => {
    history.scrollRestoration = 'manual';
    let here = location.hash;
    let back = false;
    const onPop = () => { back = true; };
    const onScroll = () => scrolls.set(here, scrollY);
    const onHash = () => {
      const to = location.hash;
      // Tabs und Zurück behalten ihre Position, neue Seiten starten oben
      const keep = to.replace(/^#\/?/, '') === '' || back;
      here = to; back = false;
      setRoute(read());
      requestAnimationFrame(() => requestAnimationFrame(() => scrollTo(0, keep ? scrolls.get(to) ?? 0 : 0)));
    };
    addEventListener('popstate', onPop); addEventListener('hashchange', onHash); addEventListener('scroll', onScroll, { passive: true });
    return () => { removeEventListener('popstate', onPop); removeEventListener('hashchange', onHash); removeEventListener('scroll', onScroll); };
  }, []);

  const { page, id } = route;
  const tab = page === 'teil' || page === 'szene' || page === 'taobao' ? '' : page === 'fit' ? 'fits' : page === 'koppeln' ? 'ich' : page;
  const known = ['', 'teil', 'szene', 'taobao', 'fuerdich', 'fits', 'fit', 'schrank', 'gemerkt', 'ich', 'koppeln'].includes(page);
  return (
    <>
      <header className="top">
        <a className="logo" href="#/" aria-label="Archive Library, zur Bibliothek">archive<i />library</a>
        <a className="icon me-top" href="#/ich" aria-label="Ich: Größen, Budget und Sicherung" aria-current={tab === 'ich' ? 'page' : undefined}><UserRound size={21} /></a>
        <nav aria-label="Hauptmenü">
          {TABS.map(([p, name, Icon]) => (
            <a key={p} href={`#/${p}`} className={p === 'ich' ? 'me-tab' : undefined} aria-current={tab === p ? 'page' : undefined}>
              <Icon size={21} strokeWidth={tab === p ? 2.3 : 1.8} /><span>{name}</span>{p === 'gemerkt' && favs > 0 && <b>{favs}</b>}
            </a>
          ))}
        </nav>
      </header>
      <main>
        {ready === 'load' && <div className="grid loading" aria-label="Katalog lädt">{Array.from({ length: 12 }, (_, i) => <div key={i} className="shot" />)}</div>}
        {ready === 'fail' && <div className="empty"><h2>Der Katalog lädt nicht</h2><p>Prüf deine Verbindung und versuch es noch mal. Deine Fits und dein Schrank sind sicher.</p><button className="btn" onClick={start}>Erneut laden</button></div>}
        {ready === 'ok' && <>
          <div hidden={page !== '' && known}><Library active={page === '' || !known} /></div>
          {page === 'teil' && <Product key={id} id={id} />}
          {page === 'szene' && <Scene />}
          {page === 'taobao' && <Taobao key={id} id={id} />}
          {page === 'fuerdich' && <ForYou />}
          {page === 'fits' && <Fits />}
          {page === 'fit' && <FitEditor key={id} id={id} />}
          {page === 'schrank' && <Closet />}
          {page === 'gemerkt' && <Favs key={id} view={id} />}
          {page === 'ich' && <Me at={id} />}
          {page === 'koppeln' && <Pair code={id} />}
        </>}
      </main>
      <div className="toast-wrap" role="status">{note && <div className="toast" key={note.id}>{note.text}{note.action && <button onClick={note.action.run}>{note.action.label}</button>}</div>}</div>
    </>
  );
}
