import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Camera, ChevronLeft, Copy } from 'lucide-react';
import { STYLES, byId, catalog, eur, img } from '../catalog';
import { bestImage, loadImage } from '../cutout';
import { toast, useStore } from '../store';
import { Chip, Sheet, Tribal, go, itemPath } from '../ui';
import { KILO, LIMIT, agents, landed, parseGoods, taobaoSearch, zh } from '../../scripts/taobao.mjs';
import type { Item } from '../types';

const HOME = 'https://www.taobao.com/';
const phone = () => matchMedia('(pointer: coarse)').matches;
const copy = (text: string, done = 'Kopiert.') => navigator.clipboard.writeText(text).then(() => toast(done), () => toast('Kopieren hat nicht geklappt. Markier den Text von Hand.'));

/** Bild als Datei laden: PNG kann in die Zwischenablage, JPG lässt sich überall teilen */
async function picture(src: string, type: 'image/png' | 'image/jpeg') {
  const el = await loadImage(src);
  const k = Math.min(1, 1000 / Math.max(el.naturalWidth, el.naturalHeight));
  const cv = document.createElement('canvas');
  cv.width = Math.round(el.naturalWidth * k); cv.height = Math.round(el.naturalHeight * k);
  const cx = cv.getContext('2d')!;
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
  cx.drawImage(el, 0, 0, cv.width, cv.height);
  return new Promise<Blob>((ok, no) => cv.toBlob((b) => (b ? ok(b) : no(new Error('kein Bild'))), type, 0.9));
}
/** Taobao nimmt Bilder nur per Hochladen oder Einfügen an, nicht per Link. Deshalb: Bild mitgeben und Taobao öffnen. */
export function ImageSearch({ item, onClose }: { item: Item; onClose: () => void }) {
  const pics = item.i;
  const [at, setAt] = useState(0);
  const [blob, setBlob] = useState<Blob | 'fail' | null>(null);
  const [done, setDone] = useState(false);
  const mobile = useMemo(phone, []);
  const q = zh(item);
  useEffect(() => { let on = true; bestImage(pics.map((p) => img(p, 640)), item.c).then((n) => on && setAt(n), () => {}); return () => { on = false; }; }, []);
  // Vorab laden: Teilen und Kopieren gehen nur direkt nach dem Tippen
  useEffect(() => {
    let on = true;
    setBlob(null); setDone(false);
    picture(img(pics[at], 1000), mobile ? 'image/jpeg' : 'image/png').then((b) => on && setBlob(b), () => on && setBlob('fail'));
    return () => { on = false; };
  }, [at]);
  const ready = blob instanceof Blob ? blob : null;
  const start = async () => {
    if (!ready) return;
    if (mobile) {
      const file = new File([ready], 'taobao-suche.jpg', { type: 'image/jpeg' });
      try {
        if (!navigator.canShare?.({ files: [file] })) throw new Error('kein Teilen');
        await navigator.share({ files: [file] });
      } catch (e) {
        if ((e as Error).name === 'AbortError') return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(ready); a.download = 'taobao-suche.jpg'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      }
      setDone(true);
      return;
    }
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': ready })]);
      setDone(true);
      window.open(HOME, '_blank', 'noopener');
    } catch { toast('Der Browser lässt das Kopieren nicht zu. Rechtsklick aufs Bild, dann „Bild kopieren“.'); }
  };
  return (
    <Sheet title="Auf Taobao suchen" onClose={onClose}>
      <p className="meta">Tipp das Bild an, auf dem das Teil am besten zu sehen ist.</p>
      <div className="pickpic">{pics.map((p, n) => <button key={p} aria-pressed={n === at} aria-label={`Bild ${n + 1}`} onClick={() => setAt(n)}><img src={img(p, 320)} alt="" /></button>)}</div>
      {blob === 'fail' ? <p className="status no">Dieses Bild lässt sich nicht laden. Nimm ein anderes oder such unten mit Worten.</p>
        : <button className="btn wide" disabled={!ready} onClick={start}>{mobile ? <><Camera size={18} /> {done ? 'Bild noch mal sichern' : 'Bild sichern oder teilen'}</> : <><Copy size={18} /> Bild kopieren und Taobao öffnen</>}</button>}
      <ol className="steps">{mobile ? <>
        <li>Wähl im Menü <strong>Bild sichern</strong>. Steht dort Taobao, geht es damit direkt.</li>
        <li><a href="taobao://">Taobao-App öffnen</a> und auf die Kamera im Suchfeld tippen.</li>
        <li>Unten das Album öffnen und das neueste Bild wählen.</li></>
        : <><li>Taobao öffnet sich in einem neuen Tab. Meld dich dort an, sonst zeigt es kaum Treffer.</li>
          <li>Klick ins Suchfeld und drück <strong>{/Mac/.test(navigator.platform) ? '⌘ V' : 'Strg + V'}</strong>.</li>
          <li>Klappt das Einfügen nicht: Kamera im Suchfeld anklicken und das Bild dort hochladen.</li></>}
      </ol>
      {!mobile && done && <p className="status yes">Das Bild liegt in deiner Zwischenablage. <a href={HOME} target="_blank" rel="noopener noreferrer">Taobao öffnen</a></p>}
      <h3>Oder mit Worten</h3>
      <div className="wrap"><a className="chip" href={taobaoSearch(q)} target="_blank" rel="noopener noreferrer"><span lang="zh">{q}</span> <ArrowUpRight size={14} /></a><button className="chip" onClick={() => copy(q)}><Copy size={14} /> Kopieren</button></div>
      <h3>Gefunden?</h3>
      <button className="btn soft" onClick={() => { onClose(); go(`/taobao/${encodeURIComponent(item.id)}`); }}>Endpreis und Bestellung</button>
    </Sheet>
  );
}
/** Agenten-Links zu einem Taobao-, Tmall-, 1688- oder Weidian-Teil */
export function AgentLinks({ text }: { text: string }) {
  const g = parseGoods(text);
  if (g === 'short') return <p className="status no">Das ist ein Kurzlink. Öffne ihn im Browser und kopier dann die lange Adresse aus der Adresszeile.</p>;
  if (!g) return null;
  return <><p className="meta">Öffnet das Teil auf der Bestellseite des Agenten:</p><div className="wrap">{agents(g).map((a) => <a key={a.name} className="chip" href={a.url} target="_blank" rel="noopener noreferrer">{a.name} <ArrowUpRight size={14} /></a>)}</div></>;
}

const BROWSE: Record<string, string> = { baggy: '超宽松 滑板 牛仔裤 男', china: 'y2k 国潮 男', berlin: '黑色 暗黑 工装裤 男', opium: '暗黑 解构 涂层 牛仔裤', y2k: '千禧 烫钻 牛仔裤', grunge: '格子 衬衫 复古 男', cyber: '机能 机车 外套', rave: '辣妹 网纱 上衣', vintage: '古着 牛仔 外套', sport: '复古 运动 外套 男', utility: '迷彩 工装裤 超宽松' };
const TERMS: [string, string][] = [['腰围', 'Bund'], ['臀围', 'Hüfte'], ['大腿围', 'Oberschenkel'], ['脚口 / 裤脚', 'Saum'], ['裤长', 'Hosenlänge'], ['胸围', 'Brust'], ['衣长', 'Länge Oberteil'], ['肩宽', 'Schulter'], ['均码', 'Einheitsgröße'], ['现货', 'sofort lieferbar'], ['预售', 'Vorbestellung, dauert länger'], ['退货', 'Rückgabe']];
const SAY: [string, string][] = [['Bitte Bund, Oberschenkel, Saum und Länge nachmessen', '请帮我测量腰围、大腿围、脚口和裤长，谢谢。'], ['Ist die Größe sofort lieferbar?', '这个尺码有现货吗？'], ['Bitte auf Flecken, Löcher und Nähte prüfen', '请检查有没有污渍、破洞和线头问题。'], ['Bitte Schuhkarton und unnötige Verpackung entfernen', '请去掉鞋盒和多余的包装。']];
const STEPS: [string, string][] = [
  ['Teil finden', 'Mit Bild oder chinesischen Worten suchen. Achte auf viele Verkäufe und auf Käuferfotos in den Bewertungen, nicht nur auf den kleinsten Preis.'],
  ['Maße lesen', 'Chinesische Größen fallen klein aus. Vergleich die Zentimeter mit einer Hose, die dir passt. Beim Saum ist oft die flache Breite gemeint, dann mal zwei nehmen.'],
  ['Link zum Agenten', 'Taobao liefert in der Regel nicht selbst nach Deutschland. Der Agent kauft für dich ein und bekommt das Paket in sein Lager in China.'],
  ['Fotos prüfen', 'Der Agent fotografiert die Ware. Schau jetzt genau hin und lass nachmessen: Eine Rückgabe klappt fast nur, solange das Teil noch in China ist.'],
  ['Sammeln', 'Der Versand ist meist der größte Posten. Mehrere Teile in einem Paket lohnen sich, das Lager ist oft wochenlang gratis.'],
  ['Versand wählen', 'Frag vor dem Bezahlen, ob Zoll und Steuer im Preis stecken. Sonst zahlst du sie an der Haustür, plus eine Gebühr des Paketdienstes.'],
];
const num = (v: string) => Math.max(0, parseFloat(v.replace(',', '.')) || 0);

export function Taobao({ id }: { id: string }) {
  const item = byId.get(id);
  const styles = useStore((s) => s.taste.styles);
  const [link, setLink] = useState('');
  const [x, setX] = useState({ price: '', local: '10', fee: '5', kg: String(item ? KILO[item.c] : 0.9).replace('.', ','), perKg: '110', kinds: '1' });
  const [photo, setPhoto] = useState(false);
  useEffect(() => { document.title = 'Taobao-Helfer'; }, []);
  const set = (k: keyof typeof x) => (e: { target: { value: string } }) => setX((o) => ({ ...o, [k]: e.target.value }));
  const rate = catalog.fx?.CNY ?? 0.12;
  const n = { price: num(x.price), local: num(x.local), fee: num(x.fee), kg: num(x.kg), perKg: num(x.perKg), kinds: Math.max(1, Math.round(num(x.kinds))), rate };
  const r = landed(n);
  const diff = item && n.price ? item.p - r.total : 0;
  const field = (k: keyof typeof x, label: string) => <label>{label}<input id={`tb-${k}`} inputMode="decimal" value={x[k]} onChange={set(k)} /></label>;
  return (
    <section className="scene taobao">
      <button className="back" onClick={() => (history.length > 1 ? history.back() : go('/'))}><ChevronLeft size={20} /> Zurück</button>
      <h1>Taobao-Helfer</h1>
      {item && <a className="tb-item" href={`#${itemPath(item.id)}`}><img src={img(item.i[0], 200)} alt="" /><span><strong>{item.t}</strong>{eur(item.p)} in der Bibliothek</span></a>}
      {item && <button className="btn soft" onClick={() => setPhoto(true)}><Camera size={18} /> Mit Bild suchen</button>}

      <div className="panels">
        <div className="panel">
          <h2>Bestellen über einen Agenten</h2>
          <div className="fields single"><label>Link von Taobao, Tmall, 1688 oder Weidian<input id="tb-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Hier einfügen" autoCapitalize="off" /></label></div>
          {link.trim() && (parseGoods(link) ? <AgentLinks text={link} /> : <p className="status no">Darin steckt kein Produktlink. Öffne das Teil und kopier die ganze Adresse.</p>)}
          <p className="meta">Bezahlt wird beim Agenten, nie hier. Gebühren und Bewertungen ändern sich oft, vergleich sie vor der ersten Bestellung und fang mit einer kleinen an.</p>
        </div>
        <div className="panel">
          <h2>Was kostet es am Ende?</h2>
          <div className="fields">{field('price', 'Preis in Yuan (¥)')}{field('local', 'Versand in China (¥)')}{field('kg', 'Gewicht in kg')}{field('perKg', 'Versand je kg (¥)')}{field('fee', 'Agenten-Gebühr in %')}{field('kinds', 'Verschiedene Warenarten')}</div>
          {n.price > 0 ? <>
            <ul className="bill">
              <li>Ware<b>{eur(r.goods)}</b></li><li>Agent<b>{eur(r.agent)}</b></li><li>Versand nach Deutschland<b>{eur(r.ship)}</b></li>
              <li>{r.goods > LIMIT ? 'Zoll, etwa 12 %' : `Zoll, 3 € je Warenart`}<b>{eur(r.duty)}</b></li><li>Abfertigung, 2 € je Warenart<b>{eur(r.handling)}</b></li><li>Einfuhrumsatzsteuer, 19 %<b>{eur(r.vat)}</b></li>
              <li className="sum">Zusammen etwa<b>{eur(r.total)}</b></li>
            </ul>
            {item && <p className={`status ${diff > 0 ? 'yes' : 'no'}`}>{diff > 0 ? `Etwa ${eur(diff)} günstiger als ${eur(item.p)} beim Shop.` : `Lohnt sich allein nicht: Der Shop nimmt ${eur(item.p)}.`}{item && catalog.shops.find((s) => s.id === item.s)?.zone === 'import' && ' Beim Shop können Zoll und Steuer noch dazukommen.'}</p>}
          </> : <p className="meta">Trag den Preis ein. Gewicht, Versand und Gebühr sind Schätzwerte, die echten Zahlen nennt dir der Agent.</p>}
          <p className="meta">Wechselkurs: 100 ¥ = {eur(100 * rate)}. Zoll nach <a href="https://www.zoll.de/DE/Privatpersonen/Postsendungen-Internetbestellungen/Sendungen-aus-einem-Nicht-EU-Staat/Zoll-und-Steuern/Internetbestellungen/internetbestellungen_node.html" target="_blank" rel="noopener noreferrer">zoll.de</a>, Stand Dezember 2026. Der Paketdienst kann eine Gebühr aufschlagen.</p>
        </div>
      </div>

      <h2>Auf Taobao stöbern</h2>
      <p className="meta">Fertige Suchen auf Chinesisch, deine Stile zuerst. Taobao verlangt dafür ein Konto.</p>
      <div className="wrap">{[...STYLES].sort((a, b) => +styles.includes(b.id) - +styles.includes(a.id)).map((s) => BROWSE[s.id] && <a key={s.id} className="chip" href={taobaoSearch(BROWSE[s.id])} target="_blank" rel="noopener noreferrer">{s.name} <ArrowUpRight size={14} /></a>)}</div>

      <Tribal className="rule" />
      <h2>So läuft eine Bestellung</h2>
      <dl>{STEPS.map(([t, d], k) => <div key={t}><dt>{k + 1}. {t}</dt><dd>{d}</dd></div>)}</dl>
      <h2>Sätze für Agent und Verkäufer</h2>
      <div className="wrap">{SAY.map(([de, cn]) => <Chip key={de} onClick={() => copy(cn, 'Auf Chinesisch kopiert.')}><Copy size={14} /> {de}</Chip>)}</div>
      <h2>Wörter in der Maßtabelle</h2>
      <ul className="terms">{TERMS.map(([cn, de]) => <li key={cn}><b lang="zh">{cn}</b> {de}</li>)}</ul>
      <h2>Finger weg</h2>
      <p className="meta tb-note">Gefälschte Markenware kann der Zoll einbehalten, dann sind Ware und Geld weg. Lass den Agenten auch keinen zu niedrigen Wert angeben: Dafür haftest am Ende du. Kleine chinesische Labels ohne fremdes Logo sind sowieso das Spannendere.</p>
      {photo && item && <ImageSearch item={item} onClose={() => setPhoto(false)} />}
    </section>
  );
}
