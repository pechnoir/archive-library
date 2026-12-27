// Taobao-Helfer: Links erkennen, an Agenten weitergeben, Endpreis schätzen, auf Chinesisch suchen.
import { safeUrl } from './finds.mjs';

/** @typedef {{ site: 'taobao' | 'tmall' | '1688' | 'weidian', id: string, url: string }} Goods */
/** Produktlink aus geteiltem Text. „short“ = Kurzlink, dessen Ziel nur Taobao kennt.
 *  @param {string} text @returns {Goods | 'short' | null} */
export function parseGoods(text) {
  const raw = text.match(/https?:\/\/[^\s<>"「」【】，。]+/)?.[0] ?? '';
  let u = safeUrl(raw);
  if (!u) return null;
  // Link eines Agenten: der Originallink oder die Nummer steckt im Parameter
  const on = (/** @type {string} */ d) => u !== null && (u.hostname === d || u.hostname.endsWith('.' + d));
  if (on('tb.cn') || on('m.tb.cn') || on('qr.1688.com')) return 'short';
  if (!on('taobao.com') && !on('tmall.com') && !on('1688.com') && !on('weidian.com')) {
    let inner = u.searchParams.get('url') ?? '';
    if (!inner) inner = u.href.match(/[?&](?:productLink|url)=([^&]+)/)?.[1] ?? '';
    for (let n = 0; n < 3 && /%[0-9a-f]{2}/i.test(inner); n++) { try { inner = decodeURIComponent(inner); } catch { break; } }
    u = safeUrl(inner);
    if (!u) return null;
  }
  const id = u.searchParams.get('id') ?? u.searchParams.get('itemID') ?? u.searchParams.get('itemId') ?? '';
  if (on('1688.com')) {
    const n = u.pathname.match(/offer\/(\d+)/)?.[1] ?? u.searchParams.get('offerId') ?? '';
    return /^\d+$/.test(n) ? { site: '1688', id: n, url: `https://detail.1688.com/offer/${n}.html` } : null;
  }
  if (!/^\d+$/.test(id)) return null;
  if (on('weidian.com')) return { site: 'weidian', id, url: `https://weidian.com/item.html?itemID=${id}` };
  return on('tmall.com') ? { site: 'tmall', id, url: `https://detail.tmall.com/item.htm?id=${id}` } : { site: 'taobao', id, url: `https://item.taobao.com/item.htm?id=${id}` };
}
/** Bestellseiten der Agenten, ohne Werbe-Codes. @param {Goods} g */
export const agents = (g) => {
  const e = encodeURIComponent(g.url);
  return [
    { name: 'Superbuy', url: `https://www.superbuy.com/en/page/buy?from=search-input&url=${e}` },
    { name: 'Sugargoo', url: `https://www.sugargoo.com/#/home/productDetail?productLink=${encodeURIComponent(e)}` },
    ...(g.site === 'taobao' || g.site === 'tmall' ? [{ name: 'CSSBuy', url: `https://www.cssbuy.com/item-${g.id}.html` }] : []),
  ];
};

// zoll.de, Internetbestellungen (Stand Dezember 2026): bis 150 € Warenwert 3 € Zoll je Warenkategorie,
// dazu seit 1.11.2026 unabhängig vom Wert 2 € Abfertigungspauschale je Warenkategorie, plus 19 % Einfuhrumsatzsteuer.
export const DUTY = 3, HANDLING = 2, VAT = 0.19, CLOTHING = 0.12, LIMIT = 150;
/** Übliches Gewicht mit Verpackung in kg, grob geschätzt */
/** @type {Record<string, number>} */
export const KILO = { pants: 0.9, jackets: 1.3, hoodies: 0.9, tops: 0.35, skirts: 0.5, shoes: 1.4, acc: 0.3 };
/** @param {{ price: number, local: number, fee: number, kg: number, perKg: number, kinds: number, rate: number }} x Preise in Yuan, fee in Prozent, rate = Euro je Yuan */
export function landed(x) {
  const goods = (x.price + x.local) * x.rate;
  const agent = goods * x.fee / 100;
  const ship = x.kg * x.perKg * x.rate;
  const duty = goods <= LIMIT ? DUTY * x.kinds : (goods + ship) * CLOTHING;
  const handling = HANDLING * x.kinds;
  const vat = (goods + ship + duty) * VAT;
  return { goods, agent, ship, duty, handling, vat, total: goods + agent + ship + duty + handling + vat };
}

/** @type {Record<string, string>} */
const ZH_MARK = { camo: '迷彩', plaid: '格子', stripe: '条纹', pinstripe: '细条纹', leopard: '豹纹', zebra: '斑马纹', snake: '蛇纹', cow: '奶牛纹', star: '星星', skull: '骷髅', flame: '火焰', tribal: '图腾', cross: '十字架', wings: '翅膀', dragon: '龙', spider: '蜘蛛', butterfly: '蝴蝶', heart: '爱心', floral: '花卉', argyle: '菱格', polka: '波点', tiedye: '扎染', patchwork: '拼接', graffiti: '涂鸦', rhinestone: '烫钻', embroidered: '刺绣', studded: '铆钉', ripped: '破洞', leather: '皮', corduroy: '灯芯绒', velour: '天鹅绒', fur: '毛绒', mesh: '网纱', lace: '蕾丝', waxed: '涂层', nylon: '尼龙' };
/** @type {Record<string, string>} */
const ZH_KIND = { jeans: '牛仔裤', cargo: '工装裤', trousers: '长裤', jogger: '卫裤', shorts: '短裤', jackets: '外套', hoodies: '连帽卫衣', sweats: '卫衣', knit: '毛衣', tees: 'T恤', longsleeves: '长袖T恤', jerseys: '球衣', shirts: '衬衫', crop: '短款上衣', skirts: '半身裙', dresses: '连衣裙', shoes: '鞋', head: '帽子', belts: '腰带', bags: '包', jewelry: '项链', eyewear: '墨镜', other: '配饰' };
/** @type {Record<string, string>} */
const ZH_COLOR = { black: '黑色', grey: '灰色', white: '白色', blue: '蓝色', brown: '棕色', green: '绿色', red: '红色', pink: '粉色', purple: '紫色', yellow: '黄色' };
/** @type {[RegExp, string, RegExp][]} */
const ZH_CUT = [[/baggy|loose|skater|balloon/i, '宽松', /pants/], [/\bwide/i, '阔腿', /pants/], [/barrel|curved/i, '弯刀', /pants/], [/flare|boot ?cut/i, '喇叭', /pants/], [/oversized?|boxy/i, 'oversize', /jackets|hoodies|tops/], [/crop/i, '短款', /jackets|hoodies|tops/]];
/** Suchworte für Taobao: Schnitt, Muster, Art, Geschlecht.
 *  @param {{ t: string, c: string, k: string, g?: string, a?: string[], f: string[], v?: string }} i */
export function zh(i) {
  const marks = (i.a ?? []).slice(0, 2).map((a) => ZH_MARK[a]).filter(Boolean);
  const cut = i.v ? '超宽松' : ZH_CUT.find(([re, , c]) => c.test(i.c) && re.test(i.t))?.[1];
  const color = !marks.length && !(i.k === 'jeans' && i.f[0] === 'blue') ? ZH_COLOR[i.f[0]] : '';
  const who = /pants|jackets|hoodies|tops/.test(i.c) ? { m: '男', w: '女' }[i.g ?? ''] : '';
  return [color, ...marks, cut, ZH_KIND[i.k] ?? '', who].filter(Boolean).join(' ');
}
/** @param {string} q */
export const taobaoSearch = (q) => `https://s.taobao.com/search?q=${encodeURIComponent(q)}`;
