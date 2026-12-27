// Baut public/data/catalog.json aus den öffentlichen Shopify-Katalogen der Shops in shops.mjs.
//   node scripts/catalog.mjs            alle Shops
//   node scripts/catalog.mjs aelfric    nur einzelne (Rest bleibt aus der letzten Datei erhalten)
// Fällt ein Shop aus, bleiben seine letzten bekannten Produkte stehen.
import { readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SHOPS } from './shops.mjs';
import { measures } from './measure.mjs';
import { mega } from './mega.mjs';
import { blocked, categorize, colorTags, genderOf, normSize, patternTags, sizeFromTitle, styleTags } from './normalize.mjs';

const OUT = new URL('../public/data/catalog.json', import.meta.url);
const MAX_EUR = 140;
const CDN = 'https://cdn.shopify.com/s/files/';
const WEIGHT = { pants: 4, jackets: 2.5, hoodies: 2, tops: 2, skirts: 1, shoes: 1.5, acc: 1.2 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url, localized, withPath) {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(url, {
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; archive-library/1.0)', ...(localized && { cookie: 'localization=DE; cart_currency=EUR' }) },
        signal: AbortSignal.timeout(25000),
      });
      if (r.status === 429 && i < 2) { await sleep(4000 * (i + 1)); continue; }
      if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { fatal: true });
      const text = await r.text();
      return withPath ? { text, path: new URL(r.url).pathname } : text;
    } catch (e) {
      if (e.fatal || i >= 1) throw e;
      await sleep(1500);
    }
  }
}

async function rates() {
  const dir = await mkdtemp(join(tmpdir(), 'fx-'));
  try {
    execFileSync('npm', ['pack', '@fawazahmed0/currency-api@latest', '--silent'], { cwd: dir, stdio: 'pipe' });
    const tgz = execFileSync('ls', [dir]).toString().trim();
    const json = execFileSync('tar', ['-xzOf', join(dir, tgz), 'package/v1/currencies/eur.json'], { maxBuffer: 1e7 }).toString();
    const { eur, date } = JSON.parse(json);
    return { date, EUR: 1, USD: 1 / eur.usd, GBP: 1 / eur.gbp, AUD: 1 / eur.aud, CAD: 1 / eur.cad, CNY: 1 / eur.cny };
  } finally { await rm(dir, { recursive: true, force: true }); }
}

/** Deutschland-Preise nur nutzen, wenn der Shop die aktive Währung auch bestätigt.
 *  Ohne ?country=DE nennt manche Startseite die Währung des Servers (USD), obwohl /products.json schon Euro liefert. */
async function market(shop) {
  const base = `https://${shop.host}`;
  try {
    const { text, path } = await get(`${base}/?country=DE`, true, true);
    const m = text.match(/Shopify\.currency = \{"active":"(\w+)"/);
    // Leitet der Shop auf einen Länderpfad wie /en-us um, gilt dessen Währung nicht für /products.json.
    if (m && path === '/') return { currency: m[1], localized: true };
  } catch { /* weiter mit der Heimatwährung */ }
  return { currency: JSON.parse(await get(`${base}/meta.json`)).currency, localized: false };
}

function convert(shop, p, fx, currency, men) {
  const type = p.product_type ?? '';
  if (blocked(p.title, type) || !p.images.length) return null;
  const hit = categorize(p.title, type) ?? categorize(p.tags.filter((t) => t.length < 30).join(' '), '');
  if (!hit) return null;
  const [cat, sub] = hit;
  const live = p.variants.filter((v) => v.available);
  if (!live.length) return null;
  const eur = (x) => Math.round(parseFloat(x) * fx[currency] * 100) / 100;
  const cheapest = live.reduce((a, b) => (+b.price < +a.price ? b : a));
  const price = eur(cheapest.price);
  if (!(price >= 3 && price <= MAX_EUR)) return null;
  const was = cheapest.compare_at_price ? eur(cheapest.compare_at_price) : 0;

  // Führt der Shop eine Herren-Kollektion, sagt sie mehr als fehlende Tags
  const gender = men?.size ? (men.has(p.handle) ? (genderOf(p, 'm') === 'w' ? 'u' : genderOf(p, 'm')) : genderOf(p, 'w')) : genderOf(p, shop.gender);
  const sizeIdx = p.options.findIndex((o) => /size|größe|groesse|taille|waist|尺寸/i.test(o.name));
  const sizes = (vs) => new Set(vs.flatMap((v) => (sizeIdx >= 0 ? normSize(v[`option${sizeIdx + 1}`], cat, shop.shoes, gender) : [])));
  let inStock = [...sizes(live)];
  if (sizeIdx < 0) inStock = shop.used ? sizeFromTitle(p.title, cat) : cat === 'acc' ? ['OS'] : [];
  const gone = [...sizes(p.variants)].filter((x) => !inStock.includes(x));

  const colorOpt = p.options.find((o) => /colou?r|farbe|颜色/i.test(o.name));
  const colorText = `${p.title} ${colorOpt?.values.join(' ') ?? ''} ${p.tags.filter((t) => /colou?r|farbe/i.test(t) && t.length < 40).join(' ')}`;
  const escName = shop.name.replace(/[^\w ]/g, '.');
  const title = p.title.replace(new RegExp(`^${escName}\\s+(?=\\S)`, 'i'), '').replace(/\s*\|\s*Inflation.*$/i, '').replace(/^[\s\-–:|·]+/, '').replace(/\s+/g, ' ').trim();
  const text = `${p.title} ${type}`;
  const m = shop.body && cat === 'pants' ? undefined : measures(p.body_html, cat); // body = Tabelle nennt Körpermaße
  const styles = styleTags(text, shop.styles, p.tags);
  const v = cat === 'pants' ? mega(p.title, sub, p.body_html, m) : undefined;
  if (v && !styles.includes('baggy')) styles.push('baggy');
  const a = patternTags(`${p.title} ${colorOpt?.values.length === 1 ? colorOpt.values[0] : ''}`, p.tags, (p.body_html ?? '').replace(/<[^>]+>/g, ' '));
  return {
    id: `${shop.id}~${p.handle}`, s: shop.id, t: title.length > 90 ? title.slice(0, 88) + '…' : title,
    ...(shop.multi && p.vendor && p.vendor.toLowerCase() !== shop.name.toLowerCase() && !/thrifted|rokit|messina|dolls kill/i.test(p.vendor) && { b: p.vendor }),
    c: cat, k: sub, g: gender, p: price, ...(was > price * 1.03 && { w: was }),
    z: inStock, ...(gone.length && { x: gone }), ...(m && { m }), ...(v && { v }), ...(a.length && { a }), y: styles, f: colorTags(colorText),
    i: p.images.slice(0, 5).map((i) => i.src.replace(CDN, '').replace(/\?.*$/, '')),
    n: (p.published_at ?? p.created_at ?? '').slice(0, 10),
    _score: styleTags(text, []).length * 2 + (sub === 'jeans' || sub === 'cargo' ? 2 : 0) + (/baggy|wide|flare|y2k|archive|opium/i.test(text) ? 3 : 0) + (price < 60 ? 1 : 0) + (v ? 8 : 0) + (men?.has(p.handle) ? 8 : 0),
  };
}

/** Beste Stücke pro Shop, über die Kategorien verteilt, höchstens zwei Farben desselben Modells. */
function pick(items, cap) {
  const seen = new Map();
  const pools = {};
  for (const it of items.sort((a, b) => b._score - a._score)) {
    const key = it.t.toLowerCase().split(/ [-|–/] /)[0].replace(/\b(black|white|gr[ea]y|blue|brown|green|red|pink|beige|washed|light|dark)\b/g, '').trim();
    const n = seen.get(key) ?? 0;
    if (n >= 2) continue;
    seen.set(key, n + 1);
    (pools[it.c] ??= []).push(it);
  }
  // Mega-Baggy zuerst, bis zu 40 % des Platzes: Davon gibt es insgesamt am wenigsten
  const out = [];
  if (pools.pants) for (const it of [...pools.pants]) if (it.v && out.length < cap * 0.4) { out.push(it); pools.pants.splice(pools.pants.indexOf(it), 1); }
  const used = Object.fromEntries(Object.keys(pools).map((c) => [c, c === 'pants' ? out.length : 0]));
  while (out.length < cap) {
    const next = Object.keys(pools).filter((c) => pools[c].length).sort((a, b) => used[a] / WEIGHT[a] - used[b] / WEIGHT[b])[0];
    if (!next) break;
    out.push(pools[next].shift());
    used[next]++;
  }
  return out.map(({ _score, ...rest }) => rest);
}

async function crawl(shop, fx) {
  const { currency, localized } = await market(shop);
  if (!fx[currency]) throw new Error(`Währung ${currency} unbekannt`);
  const raw = new Map();
  const read = async (path, pages, strict) => {
    const seen = [];
    for (let page = 1; page <= pages; page++) {
      let list;
      try {
        list = JSON.parse(await get(`https://${shop.host}${path}/products.json?limit=250&page=${page}${localized ? '&country=DE' : ''}`, localized)).products;
      } catch (e) {
        if (!strict || page > 1) break; // fehlende Kollektion / Ende
        throw e;
      }
      for (const p of list) { raw.set(p.handle, p); seen.push(p.handle); }
      if (list.length < 250) break;
      await sleep(350);
    }
    return seen;
  };
  if (!shop.collections) await read('', shop.pages ?? 2, true);
  for (const c of [...(shop.collections ?? []), ...(shop.more ?? [])]) await read(`/collections/${c}`, shop.collections ? shop.deep ?? 1 : 1);
  const men = shop.men && new Set(await read(`/collections/${shop.men}`, 3));
  const items = [...raw.values()].map((p) => convert(shop, p, fx, currency, men)).filter(Boolean);
  return { items: pick(items, shop.cap ?? 130), raw: raw.size, currency, localized };
}

const only = process.argv.slice(2);
const prev = JSON.parse(await readFile(OUT, 'utf8').catch(() => '{"items":[],"shops":[]}'));
const fx = await rates().catch((e) => { if (prev.fx) return prev.fx; throw e; });
const queue = SHOPS.filter((s) => !only.length || only.includes(s.id));
const results = {};
await Promise.all(Array.from({ length: 12 }, async () => {
  for (let shop; (shop = queue.shift());) {
    try {
      const r = await crawl(shop, fx);
      if (!r.items.length) throw new Error('0 Treffer');
      results[shop.id] = r.items;
      console.log(`ok   ${shop.id.padEnd(13)} ${String(r.items.length).padStart(3)} von ${r.raw} (${r.currency}${r.localized ? ', DE' : ''})`);
    } catch (e) {
      console.log(`FAIL ${shop.id.padEnd(13)} ${e.message} → alter Stand bleibt`);
    }
  }
}));
const updated = new Date().toISOString();
const shops = SHOPS.map(({ id, name, host, city, zone, used }) => ({ id, name, host, city, zone, ...(used && { used }), updated: results[id] ? updated : prev.shops.find((s) => s.id === id)?.updated }));
const items = SHOPS.flatMap((s) => results[s.id] ?? prev.items.filter((p) => p.s === s.id));
if (!Object.keys(results).length) { console.error('Kein Shop erreichbar, Datei unverändert.'); process.exit(1); }
await writeFile(OUT, JSON.stringify({ updated, fx, shops, items }));
console.log(`${items.length} Teile aus ${new Set(items.map((i) => i.s)).size} Shops`);
