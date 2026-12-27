import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { CATS, COLORS, NO_FILTER, PATTERNS, STYLES, catalog, hasSizes, img, search, styleName, type Filters, type Sort } from '../catalog';
import { getState, useStore } from '../store';
import { Chip, Empty, Grid, Sheet, Tribal, go } from '../ui';
import { byTaste } from '../taste';
import type { Item } from '../types';

// Andere Seiten setzen hierüber Filter („alle Teile in China Y2K“)
let apply: ((f: Partial<Filters>) => void) | null = null;
export function openLibrary(f: Partial<Filters>) { apply?.(f); go('/'); scrollTo(0, 0); }

const SORTS: [Sort, string][] = [['mix', 'Gemischt'], ['rel', 'Relevanz'], ['new', 'Neueste'], ['cheap', 'Günstigste'], ['sale', 'Größter Rabatt'], ['exp', 'Teuerste'], ['wide', 'Weiteste Hose']];

export function Library({ active }: { active: boolean }) {
  const profile = useStore((s) => s.profile);
  const taste = useStore((s) => s.taste);
  const [f, setF] = useState<Filters>(NO_FILTER);
  const [sheet, setSheet] = useState(false);
  const set = (p: Partial<Filters>) => setF((x) => ({ ...x, ...p }));
  useEffect(() => { apply = (p) => setF({ ...NO_FILTER, ...p }); return () => { apply = null; }; }, []);
  const q = useDeferredValue(f);
  const items = useMemo(() => search(q, profile, (l) => byTaste(l, getState())), [q, profile, taste]);
  const covers = useMemo(() => {
    const used = new Set<string>();
    const wide = search({ ...NO_FILTER, mega: true, sort: 'mix' }, getState().profile);
    const big = wide.find((i) => i.v === 'm' && i.k === 'jeans') ?? wide[0];
    if (big) used.add(big.s);
    const lanes = STYLES.map((s) => {
      const want = s.id === 'baggy' || s.id === 'china' || s.id === 'grunge' ? 'jeans' : s.id === 'utility' ? 'cargo' : s.id === 'opium' || s.id === 'cyber' || s.id === 'sport' || s.id === 'vintage' ? 'jackets' : '';
      const list = search({ ...NO_FILTER, style: s.id }, { ...getState().profile });
      const ok = (i: Item) => !used.has(i.s) && i.c !== 'acc' && (!want || i.k === want);
      const hit = (s.id === 'baggy' ? list.find((i) => ok(i) && !i.v && /baggy|wide|loose/i.test(i.t)) : null) ?? list.find(ok) ?? list[0];
      if (hit) used.add(hit.s);
      return [s, hit] as [typeof s, Item | undefined];
    });
    return { big, lanes };
  }, [profile.gender]);
  const cat = CATS.find((c) => c.id === f.cat);
  const extra = [f.eu, f.used, f.sale, f.shops.length, f.colors.length, f.patterns.length, !['mix', 'rel'].includes(f.sort), f.max && ![30, 50, 80].includes(f.max)].filter(Boolean).length;
  const patterns = useMemo(() => { const n = new Map<string, number>(); for (const i of catalog.items) for (const a of i.a ?? []) n.set(a, (n.get(a) ?? 0) + 1); return Object.keys(PATTERNS).filter((a) => (n.get(a) ?? 0) >= 15); }, []);
  const dirty = JSON.stringify(f) !== JSON.stringify(NO_FILTER);
  const measured = Object.values(profile.body ?? {}).some(Boolean);
  const plain = !f.q && !f.style && !f.cat && !f.mega;
  const toggleMega = () => set(f.mega ? { mega: false, sort: f.sort === 'wide' ? 'mix' : f.sort } : { mega: true, cat: '', sub: '', style: '' });
  const proven = useMemo(() => (f.mega ? items.filter((i) => i.v === 'm').length : 0), [items, f.mega]);

  useEffect(() => { document.title = active ? 'Archive Library' : document.title; }, [active]);
  return (
    <section className="library">
      {plain && <div className="mast"><Tribal /><h1>Archive Library</h1></div>}
      <div className="search">
        <Search size={20} />
        <input id="q" type="search" value={f.q} onChange={(e) => set({ q: e.target.value })} placeholder="Baggy Jeans, Personsoul, Leder …" aria-label="Bibliothek durchsuchen" enterKeyHint="search" />
        {f.q && <button className="icon" aria-label="Suche leeren" onClick={() => set({ q: '' })}><X size={18} /></button>}
      </div>

      {plain && <div className="lanes">
        {covers.big && <button className="lane" onClick={toggleMega}><img src={img(covers.big.i[0], 520)} alt="" /><strong>Mega Baggy</strong></button>}
        {covers.lanes.map(([s, i]) => (
          <button key={s.id} className="lane" onClick={() => { set({ style: s.id }); }}>
            {i && <img src={img(i.i[0], 520)} alt="" />}
            <strong>{s.name}</strong>
          </button>
        ))}
        <a className="lane more" href="#/taobao"><Tribal kind="side" /><strong>Taobao-Helfer</strong><span>Mit Bild suchen, Endpreis rechnen, über einen Agenten bestellen</span><ArrowRight /></a>
        <a className="lane more" href="#/szene"><Tribal kind="side" /><strong>Szene-Guide</strong><span>Was die Richtungen ausmacht und wo es in Berlin billig wird</span><ArrowRight /></a>
      </div>}

      <div className="bar">
        <div className="scroller">
          {f.style && <button className="chip on" onClick={() => set({ style: '' })}>{styleName(f.style)} <X size={14} /></button>}
          <Chip on={!f.cat} onClick={() => set({ cat: '', sub: '' })}>Alles</Chip>
          {CATS.map((c) => <Chip key={c.id} on={f.cat === c.id} onClick={() => set({ cat: c.id, sub: '' })}>{c.name}</Chip>)}
        </div>
        {!!cat?.subs.length && <div className="scroller sub">{cat.subs.map(([id, name]) => <Chip key={id} on={f.sub === id} onClick={() => set({ sub: f.sub === id ? '' : id })}>{name}</Chip>)}</div>}
        <div className="scroller tools">
          <button className="chip" onClick={() => setSheet(true)}><SlidersHorizontal size={15} /> Filter{extra > 0 && <b>{extra}</b>}</button>
          <Chip on={f.mega} onClick={toggleMega}>Mega Baggy</Chip>
          {f.mega && <Chip on={f.sort === 'wide'} onClick={() => set({ sort: f.sort === 'wide' ? 'mix' : 'wide' })}>Weiteste zuerst</Chip>}
          <Chip on={f.sort === 'rel'} onClick={() => set({ sort: f.sort === 'rel' ? 'mix' : 'rel' })}>Relevanz</Chip>
          <Chip on={f.mine} onClick={() => (hasSizes(profile) ? set({ mine: !f.mine }) : go('/ich'))}>{hasSizes(profile) ? 'In meiner Größe' : 'Größe eintragen'}</Chip>
          <Chip on={f.like} onClick={() => (measured ? set({ like: !f.like }) : go('/ich/masse'))}>Wie meine Lieblingsteile</Chip>
          {[30, 50, 80].map((n) => <Chip key={n} on={f.max === n} onClick={() => set({ max: f.max === n ? 0 : n })}>bis {n} €</Chip>)}
          {dirty && <button className="chip ghost" onClick={() => setF(NO_FILTER)}>Zurücksetzen</button>}
        </div>
      </div>

      <p className="count" aria-live="polite">{items.length.toLocaleString('de-DE')} Teile{items.length > 1 && ` aus ${new Set(items.map((i) => i.s)).size} Shops`}</p>
      {f.mega && !!items.length && <p className="meta mega">{proven} davon laut Maßtabelle: Saum ab 66 cm rundherum oder Oberschenkel ab 76 cm (normal baggy: 56 bis 64 cm Saum). Die übrigen heißen beim Shop so.</p>}
      {items.length ? <Grid items={items} />
        : <Empty title="Nichts gefunden"><p>Mit weniger Filtern oder einem englischen Suchwort findest du meistens mehr.</p><button className="btn" onClick={() => setF({ ...NO_FILTER, q: f.q })}>Filter entfernen</button></Empty>}

      {sheet && <Sheet title="Filter" onClose={() => setSheet(false)} foot={<><button className="btn soft" onClick={() => setF({ ...NO_FILTER, q: f.q })}>Zurücksetzen</button><button className="btn" onClick={() => setSheet(false)}>{items.length.toLocaleString('de-DE')} Teile zeigen</button></>}>
        <h3>Sortieren</h3>
        <div className="wrap">{SORTS.map(([id, n]) => <Chip key={id} on={f.sort === id} onClick={() => set({ sort: id })}>{n}</Chip>)}</div>
        <h3><label htmlFor="max">Höchstpreis: {f.max ? `${f.max} €` : 'egal'}</label></h3>
        <input id="max" type="range" min={10} max={145} step={5} value={f.max || 145} onChange={(e) => set({ max: +e.target.value >= 145 ? 0 : +e.target.value })} />
        <h3>Sparen</h3>
        <div className="wrap">
          <Chip on={f.sale} onClick={() => set({ sale: !f.sale })}>Reduziert</Chip>
          <Chip on={f.used} onClick={() => set({ used: !f.used })}>Second Hand</Chip>
          <Chip on={f.eu} onClick={() => set({ eu: !f.eu })}>EU-Shop, kein Zoll</Chip>
        </div>
        <h3>Farbe</h3>
        <div className="wrap">{Object.entries(COLORS).map(([id, [n, hex]]) => <Chip key={id} on={f.colors.includes(id)} onClick={() => set({ colors: toggle(f.colors, id) })}><i className="dot" style={{ background: hex }} />{n}</Chip>)}</div>
        <h3>Muster & Material</h3>
        <div className="wrap">{patterns.map((id) => <Chip key={id} on={f.patterns.includes(id)} onClick={() => set({ patterns: toggle(f.patterns, id) })}>{PATTERNS[id][2]}</Chip>)}</div>
        <h3>Stil</h3>
        <div className="wrap">{STYLES.map((s) => <Chip key={s.id} on={f.style === s.id} onClick={() => set({ style: f.style === s.id ? '' : s.id })}>{s.name}</Chip>)}</div>
        <h3>Shop</h3>
        <div className="wrap">{catalog.shops.map((s) => <Chip key={s.id} on={f.shops.includes(s.id)} onClick={() => set({ shops: toggle(f.shops, s.id) })}>{s.name}</Chip>)}</div>
      </Sheet>}
    </section>
  );
}
export const toggle = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);

