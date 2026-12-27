/** Geteilten Text („Schau mal … https://…“) in Link, Plattform und Name zerlegen */
/** @type {[RegExp, string][]} */
const SITES = [[/(^|\.)vinted\.(de|com|co\.uk|at|fr|nl|pl|it|es|be|se|ch|dk|fi|cz)$/, 'Vinted'], [/(^|\.)kleinanzeigen\.de$/, 'Kleinanzeigen'], [/(^|\.)sellpy\.(de|com|co\.uk|at|fr|nl|pl|it|es|be|se|ch|dk|fi|cz)$/, 'Sellpy'], [/(^|\.)ebay\.(de|com|co\.uk|at|fr|nl|pl|it|es|be|se|ch|dk|fi|cz)$/, 'eBay'], [/(^|\.)depop\.com$/, 'Depop'], [/(^|\.)(taobao|tmall)\.com$|(^|\.)tb\.cn$/, 'Taobao'], [/(^|\.)1688\.com$/, '1688'], [/(^|\.)weidian\.com$/, 'Weidian'], [/(^|\.)grailed\.com$/, 'Grailed']];
/** @param {string} raw @returns {URL | null} */
export function safeUrl(raw) {
  try { const u = new URL(raw); return u.protocol === 'https:' || u.protocol === 'http:' ? u : null; } catch { return null; }
}
/** @param {string} url @returns {string} */
export const siteOf = (url) => {
  const h = safeUrl(url)?.hostname;
  return h ? SITES.find(([re]) => re.test(h))?.[1] ?? h.replace(/^www\./, '') : '';
};
/** @param {string} text @returns {{ url: string, name: string }} */
export function parseShare(text) {
  const raw = text.match(/https?:\/\/[^\s<>"]+/)?.[0].replace(/[).,!]+$/, '') ?? '';
  const u = safeUrl(raw);
  if (!u) return { url: '', name: '' };
  const parts = u.pathname.split('/').filter(Boolean);
  const slug = parts.find((p) => /^\d+-[a-z]/i.test(p)) ?? (/kleinanzeigen/.test(u.hostname) && parts[0] === 's-anzeige' ? parts[1] : '') ?? '';
  let name = slug;
  try { name = decodeURIComponent(slug); } catch { /* kaputte Kodierung: so lassen */ }
  name = name.replace(/^\d+-/, '').replace(/-/g, ' ').trim();
  return { url: u.href, name: name && name[0].toUpperCase() + name.slice(1) };
}
