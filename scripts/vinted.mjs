// Liest Vinted-Likes aus einer kopierten Favoritenseite. Kein Login, kein Abruf: nur das, was im Einfügen steckt.
import { categorize, colorTags } from './normalize.mjs';
import { parseShare, safeUrl, siteOf } from './finds.mjs';

/** @typedef {{ vid: string, url: string, name: string, brand: string, size: string, price: number, img: string, sold: boolean }} Like */
const KEYS = { brand: 'marke|brand|marque|marca|merk|marka', size: 'größe|size|taille|taglia|talla|maat|rozmiar', state: 'zustand|condition|état|condizioni|estado|staat|stan' };
const ANY = Object.values(KEYS).join('|');
const MONEY = /(?:€\s?(\d[\d.,\s\u00a0]*)|(\d[\d.\u00a0]*(?:,\d{1,2}|\.\d{2})?)\s?(?:€|EUR\b))/g;
/** @param {string} s */
const num = (s) => { const t = s.replace(/[\s\u00a0]/g, ''); return parseFloat(/,\d{1,2}$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')) || 0; };
/** Preis mit Käuferschutz, falls genannt, sonst der erste. @param {string} s */
export function priceIn(s) {
  const all = [...s.matchAll(MONEY)].map((m) => ({ n: num(m[1] ?? m[2]), end: m.index + m[0].length }));
  return (all.find((m) => /^\s*(inkl|incl|inc\.|compris|z ochroną)/i.test(s.slice(m.end, m.end + 14))) ?? all[0])?.n ?? 0;
}
/** „Baggy Jeans, Marke: Southpole, Zustand: Gut, Größe: L, 18,00 €, 19,60 € inkl. Käuferschutz“
 *  @param {string} label */
export function fromLabel(label) {
  const get = (/** @type {string} */ k) => label.match(new RegExp(`(?:^|[,\\n·])\\s*(?:${k})\\s*:\\s*(.+?)(?=\\s*(?:,\\s*(?:${ANY})\\s*:|,\\s*€?\\s?\\d[\\d.]*(?:[.,]\\d{2})?\\s?€|,\\s*€|\\n|$))`, 'i'))?.[1].trim() ?? '';
  const cut = label.search(new RegExp(`,\\s*(?:${ANY})\\s*:`, 'i'));
  const name = cut > 0 ? label.slice(0, cut) : '';
  return { name: name.trim(), brand: get(KEYS.brand), size: get(KEYS.size), price: priceIn(label) };
}
const SOLD = /^(verkauft|sold|vendu|venduto|vendido|verkocht|reserviert|reserved)$/i;
/** Sichtbarer Text einer Karte: Marke, „L · Sehr gut“, Preise. @param {string[]} lines */
export function fromLines(lines) {
  const at = lines.findIndex((l) => / · /.test(l));
  const line = at >= 0 ? lines[at].split(' · ')[0].trim() : '';
  const brand = at > 0 && !new RegExp(MONEY.source).test(lines[at - 1]) && !/^\d+$/.test(lines[at - 1]) && !SOLD.test(lines[at - 1]) ? lines[at - 1] : '';
  return { brand, size: line, price: priceIn(lines.join('\n')), sold: lines.some((l) => SOLD.test(l)) };
}
/** @param {string} href @returns {{ vid: string, url: string } | null} */
export function vintedItem(href) {
  const u = safeUrl(href);
  const vid = u && siteOf(u.href) === 'Vinted' ? u.pathname.match(/^\/items\/(\d+)/)?.[1] : '';
  return u && vid ? { vid, url: u.origin + u.pathname } : null;
}
/** @param {Element} el */
const idOf = (el) => vintedItem(el.getAttribute('href') ?? '')?.vid ?? '';
/** @param {Element} el @returns {string[]} */
function linesOf(el) {
  /** @type {string[]} */
  const out = [];
  const walk = (/** @type {Node} */ n) => { for (const c of n.childNodes) if (c.nodeType === 3) { const t = (c.nodeValue ?? '').replace(/\s+/g, ' ').trim(); if (t) out.push(t); } else if (!/^(SCRIPT|STYLE)$/.test(c.nodeName)) walk(c); };
  walk(el);
  return out;
}
/** @param {Element | undefined | null} el */
const srcOf = (el) => { const u = safeUrl(el?.getAttribute('src') ?? ''); return u?.protocol === 'https:' && /(^|\.)vinted\.(net|com)$/.test(u.hostname) ? u.href : ''; };
/** @param {Document} doc @param {string} text @returns {Like[]} */
export function readLikes(doc, text = '') {
  /** @type {Map<string, Like>} */
  const out = new Map();
  const nodes = [...doc.querySelectorAll('a[href], img')];
  nodes.forEach((a, n) => {
    const hit = a.nodeName === 'A' ? vintedItem(a.getAttribute('href') ?? '') : null;
    if (!hit || out.has(hit.vid)) return;
    // Karte = größter Kasten, in dem nur dieses eine Teil verlinkt ist
    let card = a;
    while (card.parentElement && card.parentElement.nodeName !== 'BODY' && [...card.parentElement.querySelectorAll('a[href]')].every((x) => ['', hit.vid].includes(idOf(x)))) card = card.parentElement;
    let img = [...card.querySelectorAll('img')].find((i) => srcOf(i) && !/avatar|profil/i.test(i.getAttribute('alt') ?? ''));
    if (!img) for (let k = n - 1; k >= 0 && nodes[k].nodeName === 'IMG'; k--) if (srcOf(nodes[k])) { img = /** @type {HTMLImageElement} */ (nodes[k]); break; }
    const own = [...card.querySelectorAll('a[href]')].filter((x) => idOf(x) === hit.vid);
    const labels = [...(card === a ? [a] : own), ...(img ? [img] : [])].flatMap((x) => [x.getAttribute('title'), x.getAttribute('aria-label'), x.getAttribute('alt')]).filter((x) => !!x);
    const l = fromLabel(labels.sort((x, y) => (y ?? '').length - (x ?? '').length)[0] ?? ''), s = fromLines(linesOf(card));
    out.set(hit.vid, { ...hit, name: l.name || parseShare(hit.url).name, brand: l.brand || s.brand, size: l.size || s.size, price: l.price || s.price, img: srcOf(img), sold: s.sold });
  });
  // Nur Links eingefügt, einer oder viele
  if (!out.size) for (const m of text.matchAll(/https?:\/\/[^\s<>"]+/g)) { const hit = vintedItem(m[0]); if (hit && !out.has(hit.vid)) out.set(hit.vid, { ...hit, name: parseShare(hit.url).name, brand: '', size: '', price: 0, img: '', sold: false }); }
  return [...out.values()];
}

/** Deutsche Zusammensetzungen, die der Katalog nicht kennt */
/** @type {[string, RegExp][]} */
const DE = [
  ['shoes', /schuh|sneaker|stiefel|turnschuh/i], ['acc', /g(ü|ue)rtel|m(ü|ue)tze|tasche\b|rucksack|kette\b|schal\b|sonnenbrille|handschuh/i],
  ['jackets', /jacke|m(a|ä)ntel|weste\b|parka|blouson/i], ['hoodies', /pull(i|over)|strick|kapuze|sweater|cardigan/i],
  ['pants', /hose|jeans|baggy|cargo|jorts|jnco/i], ['skirts', /rock\b|r(ö|oe)cke|kleid\b/i], ['tops', /hemd|bluse|oberteil|langarm|shirt|trikot|\btop\b|\btee\b/i],
];
/** Art und Farbe aus dem Namen raten; leer = unklar. @param {string} name @returns {{ c: string, color: string }} */
export function guess(name) {
  const strick = /strickjacke/i.test(name);
  const c = strick ? 'hoodies' : categorize(name, '')?.[0] ?? DE.find(([, re]) => re.test(name))?.[0] ?? '';
  return { c, color: colorTags(name.replace(/denim/gi, '').replace(/\brote[rsnm]?\b/gi, 'rot'))[0] ?? '' };
}
