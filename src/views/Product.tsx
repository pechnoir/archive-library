import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, ChevronLeft, Layers, Shirt } from 'lucide-react';
import { alternatives, brandOf, byId, bySize, catName, catalog, eur, fits, hasSizes, img, linkOf, live, matching, mySizes, secondHand, shopOf, sizeLabel, styleName, type Live } from '../catalog';
import { bestImage } from '../cutout';
import { getState, toast, update, useStore } from '../store';
import { Empty, HeartBtn, Price, Row, Tribal, go } from '../ui';
import { newFit, pieceFrom, pieceOwn } from './Fits';
import { openLibrary } from './Library';
import { MeasureUp } from './Measure';
import { WorthIt } from './Worth';

export function Product({ id }: { id: string }) {
  const profile = useStore((s) => s.profile);
  const closet = useStore((s) => s.closet);
  const item = byId.get(id) ?? getState().favs.find((f) => f.item.id === id)?.item;
  const [now, setNow] = useState<Live | 'gone' | 'fail' | null>(null);
  const [pick, setPick] = useState(false);
  useEffect(() => {
    if (!item) return;
    document.title = `${item.t}, ${brandOf(item)}`;
    let on = true;
    live(item).then((r) => on && setNow(r), () => on && setNow('fail'));
    return () => { on = false; };
  }, [id]);
  const alts = useMemo(() => (item ? alternatives(item, profile) : []), [id, profile]);
  const match = useMemo(() => (item ? matching(item, profile) : []), [id, profile]);
  if (!item) return <Empty title="Dieses Teil ist weg"><p>Der Shop hat es aus dem Sortiment genommen.</p><button className="btn" onClick={() => go('/')}>Zur Bibliothek</button></Empty>;

  const shop = shopOf(item);
  const L = now && typeof now === 'object' ? now : null;
  const sizes = L?.sizes.length ? L.sizes : [...item.z.map((z) => ({ z, ok: true })), ...(item.x ?? []).map((z) => ({ z, ok: false }))].sort((a, b) => bySize(a.z, b.z));
  const mine = mySizes(item.c, profile);
  const state = fits({ ...item, z: sizes.filter((s) => s.ok).map((s) => s.z), x: sizes.filter((s) => !s.ok).map((s) => s.z) }, profile);
  const pics = L?.images.length ? L.images.slice(0, 10).map((u) => `${u}${u.includes('?') ? '&' : '?'}width=1000`) : item.i.map((p) => img(p, 1000));
  const soldOut = now === 'gone' || (L && !L.available);
  const owned = closet.some((c) => c.id === 'own~' + item.id);
  const over = item.p > profile.budget;
  const addOwn = async () => {
    const at = await bestImage(item.i.map((p) => img(p, 640)), item.c).catch(() => 0);
    update((s) => ({ closet: [{ id: 'own~' + item.id, name: item.t, c: item.c, brand: brandOf(item), size: '', color: item.f[0] ?? '', price: item.p, img: img(item.i[at] ?? item.i[0], 900), added: Date.now() }, ...s.closet] }));
    toast('Liegt jetzt in deinem Schrank.', { label: 'Ansehen', run: () => go('/schrank') });
  };
  return (
    <article className="product">
      <button className="back" onClick={() => (history.length > 1 ? history.back() : go('/'))}><ChevronLeft size={20} /> Zurück</button>
      <div className="main"><div className="gallery" tabIndex={0} aria-label="Produktbilder">{pics.map((u, n) => <img key={u} src={u} alt={n ? '' : item.t} loading={n > 1 ? 'lazy' : 'eager'} />)}</div>
      <div className="info">
        <button className="brand link" onClick={() => openLibrary({ shops: [item.s] })}>{brandOf(item)}</button>
        <h1>{item.t}</h1>
        <div className="big-price"><Price item={item} /></div>
        <p className="meta">{shop.name}, {shop.city}. Preis vom {new Date(shop.updated ?? catalog.updated).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })}.
          {shop.zone === 'import' && ' Versand von außerhalb der EU möglich: Dann kommen 19 % Einfuhrumsatzsteuer und meist 3 € Zoll dazu, falls der Shop das nicht schon einrechnet.'}</p>

        {sizes.length > 0 && <div className="sizes" role="list" aria-label="Größen">{sizes.map(({ z, ok }) => <span role="listitem" key={z} className={`${ok ? '' : 'out'} ${mine.includes(z) ? 'mine' : ''}`} aria-label={`${sizeLabel(z)} ${ok ? 'verfügbar' : 'ausverkauft'}`}>{sizeLabel(z)}</span>)}</div>}
        <p className={`status ${soldOut || state === false ? 'no' : state ? 'yes' : ''}`}>
          {now === null ? 'Frage den Shop nach dem aktuellen Stand …'
            : soldOut ? 'Gerade ausverkauft.'
            : `${state === true ? 'In deiner Größe da.' : state === false ? 'In deiner Größe gerade nicht da.' : sizes.length ? 'Lieferbar.' : 'Größe steht im Shop.'} ${L ? 'Eben live geprüft.' : 'Live-Prüfung hat nicht geklappt, das ist der Stand vom letzten Abgleich.'}`}
          {!hasSizes(profile) && <> <a href="#/ich">Größen eintragen</a></>}
        </p>

        <a className="btn wide" href={linkOf(item)} target="_blank" rel="noopener">Bei {shop.name} ansehen <ArrowUpRight size={18} /></a>
        <div className="acts">
          <HeartBtn item={item} big />
          <button className="btn soft" onClick={() => setPick(!pick)} aria-expanded={pick}><Layers size={18} /> In einen Fit</button>
          <button className="btn soft" disabled={owned} onClick={addOwn}><Shirt size={18} /> {owned ? 'In deinem Schrank' : 'Hab ich'}</button>
        </div>
        {pick && <FitPick onPick={(fitId) => {
          const piece = pieceFrom(item);
          const target = fitId ?? newFit([]);
          update((s) => ({ fits: s.fits.map((f) => (f.id === target ? { ...f, updated: Date.now(), pieces: [...f.pieces, piece] } : f)) }));
          go(`/fit/${target}`);
        }} />}
        <div className="wrap">{item.y.map((y) => <button key={y} className="chip" onClick={() => openLibrary({ style: y, cat: item.c })}>{styleName(y)}</button>)}<button className="chip" onClick={() => openLibrary({ cat: item.c })}>{catName(item.c)}</button></div>
        {L?.text && <details><summary>Beschreibung vom Shop</summary><p className="desc">{L.text.slice(0, 1800)}</p></details>}
      </div></div>

      <div className="panels">
        <WorthIt thing={{ id: item.id, name: item.t, c: item.c, colors: item.f, styles: item.y, price: item.p, k: item.k }} onFit={(list) => go(`/fit/${newFit([pieceFrom(item), ...list.map((o) => pieceOwn(o))])}`)} />
        <MeasureUp item={{ ...item, z: sizes.filter((s) => s.ok).map((s) => s.z) }} />
      </div>

      <Tribal className="rule" />
      <section className="alts">
        <h2>{over ? 'Über deinem Budget? Das hier geht auch' : 'Ähnlich, aber günstiger'}</h2>
        {alts.length ? <Row items={alts} base={item.p} /> : <p className="meta">In der Bibliothek gibt es gerade nichts Ähnliches, das weniger kostet.</p>}
        <h3>Gebraucht suchen, bis {eur(Math.max(5, Math.floor(item.p * 0.8)))}</h3>
        <div className="wrap">{secondHand(item).map((s) => <a key={s.name} className="chip" href={s.url} target="_blank" rel="noopener noreferrer">{s.name} <ArrowUpRight size={14} /></a>)}</div>
      </section>
      <section className="alts">
        <div className="head"><h2>Passt dazu</h2><button className="btn soft" onClick={() => {
          const cats = new Set([item.c]);
          const set = match.filter((m) => !cats.has(m.c) && cats.add(m.c)).slice(0, 4);
          go(`/fit/${newFit([item, ...set].map((i) => pieceFrom(i)))}`);
        }}><Layers size={18} /> Fit daraus bauen</button></div>
        <Row items={match} />
      </section>
    </article>
  );
}
function FitPick({ onPick }: { onPick: (id: string | null) => void }) {
  const list = useStore((s) => s.fits);
  return <div className="wrap fitpick"><button className="chip on" onClick={() => onPick(null)}>Neuer Fit</button>{list.slice(0, 8).map((f) => <button key={f.id} className="chip" onClick={() => onPick(f.id)}>{f.name}</button>)}</div>;
}

