import { ArrowUpRight, ChevronLeft } from 'lucide-react';
import { NO_FILTER, STYLES, img, search } from '../catalog';
import { useStore } from '../store';
import { Tribal } from '../ui';
import { openLibrary } from './Library';

const SAVE: [string, string][] = [
  ['Erst gebraucht, dann neu', 'Baggy Denim, Trackjacken und Leder werden mit dem Tragen besser. Such auf Vinted und Kleinanzeigen nach „Southpole“, „Ecko“, „Karl Kani“, „Miss Sixty“ oder „Diesel“ statt nach „Y2K“. Das Wort treibt den Preis.'],
  ['Ein Statement pro Fit', 'Gib das Geld für die Hose oder die Jacke aus, der Rest darf ein weißes Tanktop sein.'],
  ['Einfuhr mitrechnen', 'Bei Paketen von außerhalb der EU kommen 19 % Einfuhrumsatzsteuer dazu und seit Juli 2026 pauschal 3 € Zoll, je nach Quelle pro Warenart oder pro Sendung. Mehrere Teile zusammen zu bestellen spart vor allem Versand.'],
  ['Größe größer ist nicht baggy', 'Eine zu große Slim-Jeans bleibt am Bein eng. Vergleich die Saumweite in der Maßtabelle, ab etwa 25 cm fällt sie wirklich über den Schuh.'],
];
const BERLIN: [string, string][] = [
  ['Humana am Frankfurter Tor', 'Mehrere Etagen Second Hand in Friedrichshain, vom Alltagsteil bis zur Vintage-Abteilung.'],
  ['PicknWeight', 'Vintage nach Kilopreis, mehrere Filialen. Der Preis kann je nach Tag schwanken, leichte Teile lohnen sich am meisten.'],
  ['ReSales', 'Kette mit einfachen, günstigen Basics. Gut für Hemden, Gürtel und Lederjacken.'],
  ['Flohmarkt im Mauerpark', 'Sonntags. Bei privaten Ständen am Nachmittag handeln, wenn keiner mehr einpacken will.'],
];
const MORE: [string, string, string][] = [
  ['Jaded London', 'https://jadedldn.com', 'Colossus Jeans, um 75 £. Gebraucht oft die Hälfte.'],
  ['Homeboy', 'https://www.blue-tomato.com/de-DE/', 'X-tra Baggy und Monster Jeans, bei Blue Tomato um 70 bis 100 €.'],
  ['Lewkin', 'https://lewkin.com', 'Koreanischer Acubi- und Y2K-Look.'],
  ['Buffalo', 'https://www.buffalo-boots.com', 'Plateau-Schuhe, der Berliner Rave-Klassiker.'],
  ['Iriedaily', 'https://www.iriedaily.de', 'Streetwear aus Kreuzberg, seit 1994.'],
  ['Mingstreet', 'https://www.mingstreet.com', 'Sammelshop für chinesische Labels.'],
];
export function Scene() {
  const profile = useStore((s) => s.profile);
  return (
    <section className="scene">
      <button className="back" onClick={() => history.back()}><ChevronLeft size={20} /> Zurück</button>
      <h1>Szene-Guide</h1>
      {STYLES.map((s) => {
        const list = search({ ...NO_FILTER, style: s.id }, profile);
        const shots = list.filter((i, n) => list.findIndex((x) => x.s === i.s) === n).slice(0, 4);
        return <article key={s.id}><div><h2>{s.name}</h2><p>{s.text}</p><button className="btn soft" onClick={() => openLibrary({ style: s.id })}>{list.length.toLocaleString('de-DE')} Teile ansehen</button></div>
          <div className="shots">{shots.map((i) => <a key={i.id} className="shot" href={`#/teil/${encodeURIComponent(i.id)}`}><img src={img(i.i[0], 360)} alt={i.t} loading="lazy" /></a>)}</div></article>;
      })}
      <Tribal className="rule" />
      <h2>Wenig Geld, guter Fit</h2>
      <dl>{SAVE.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
      <h2>Offline in Berlin</h2>
      <dl>{BERLIN.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
      <h2>Lohnt sich, aber nicht im Katalog</h2>
      <p className="meta">Diese Shops sind nicht im automatischen Abgleich, meist weil sie ihn sperren. Schau direkt vorbei.</p>
      <dl>{MORE.map(([t, u, d]) => <div key={t}><dt><a href={u} target="_blank" rel="noopener">{t} <ArrowUpRight size={15} /></a></dt><dd>{d}</dd></div>)}</dl>
    </section>
  );
}
