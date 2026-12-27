// Baut aus einem Katalogteil die Suchworte für Gebraucht-Plattformen: Muster zuerst, dann Schnitt, dann Art.
/** Muster: [englisch, deutsch, Name im Filter]. Endet das deutsche Wort auf „~“, wird es gebeugt (kariert~ → karierte Hose). */
/** @type {Record<string, [string, string, string]>} */
export const PATTERNS = {
  camo: ['camo', 'camouflage', 'Camo'], plaid: ['plaid', 'kariert~', 'Karo'], stripe: ['striped', 'gestreift~', 'Streifen'], pinstripe: ['pinstripe', 'nadelstreifen', 'Nadelstreifen'],
  leopard: ['leopard', 'leo', 'Leopard'], zebra: ['zebra', 'zebra', 'Zebra'], snake: ['snake print', 'schlangenmuster', 'Schlange'], cow: ['cow print', 'kuhmuster', 'Kuh'],
  star: ['star', 'sterne', 'Sterne'], skull: ['skull', 'totenkopf', 'Skull'], flame: ['flame', 'flammen', 'Flammen'], tribal: ['tribal', 'tribal', 'Tribal'], cross: ['cross', 'kreuz', 'Kreuze'], wings: ['wings', 'flügel', 'Flügel'],
  dragon: ['dragon', 'drachen', 'Drachen'], spider: ['spider', 'spinne', 'Spinne'], butterfly: ['butterfly', 'schmetterling', 'Schmetterling'], heart: ['heart', 'herz', 'Herzen'], floral: ['floral', 'blumen', 'Blumen'], argyle: ['argyle', 'argyle', 'Argyle'], polka: ['polka dot', 'gepunktet~', 'Punkte'],
  tiedye: ['tie dye', 'batik', 'Batik'], patchwork: ['patchwork', 'patchwork', 'Patchwork'], graffiti: ['graffiti', 'graffiti', 'Graffiti'],
  rhinestone: ['rhinestone', 'strass', 'Strass'], embroidered: ['embroidered', 'bestickt~', 'Stickerei'], studded: ['studded', 'nieten', 'Nieten'], ripped: ['ripped', 'ripped', 'Zerrissen'],
  leather: ['leather', 'leder', 'Leder'], corduroy: ['corduroy', 'cord', 'Cord'], velour: ['velour', 'velours', 'Velours'], fur: ['faux fur', 'kunstfell', 'Fell'], mesh: ['mesh', 'mesh', 'Mesh'], lace: ['lace', 'spitze', 'Spitze'], waxed: ['waxed', 'gewachst~', 'Gewachst'], nylon: ['nylon', 'nylon', 'Nylon'],
};
/** Art: [englisch, deutsch, Endung für Adjektive] */
/** @type {Record<string, [string, string, string]>} */
const KIND = {
  jeans: ['jeans', 'jeans', 'e'], cargo: ['cargo pants', 'cargohose', 'e'], trousers: ['pants', 'hose', 'e'], jogger: ['track pants', 'jogginghose', 'e'], shorts: ['shorts', 'shorts', 'e'],
  jackets: ['jacket', 'jacke', 'e'], hoodies: ['hoodie', 'hoodie', 'er'], sweats: ['sweater', 'pullover', 'er'], knit: ['knit sweater', 'strickpullover', 'er'],
  tees: ['t-shirt', 't-shirt', 'es'], longsleeves: ['longsleeve', 'longsleeve', 'es'], jerseys: ['jersey', 'trikot', 'es'], shirts: ['shirt', 'hemd', 'es'], crop: ['top', 'top', 'es'],
  skirts: ['skirt', 'rock', 'er'], dresses: ['dress', 'kleid', 'es'], shoes: ['shoes', 'schuhe', 'e'], head: ['cap', 'cap', 'e'], belts: ['belt', 'gürtel', 'er'], bags: ['bag', 'tasche', 'e'], jewelry: ['necklace', 'kette', 'e'], eyewear: ['sunglasses', 'sonnenbrille', 'e'],
};
/** @type {Record<string, [string, string]>} */
const COLOR = { black: ['black', 'schwarz~'], grey: ['grey', 'grau~'], white: ['white', 'weiß~'], blue: ['blue', 'blau~'], brown: ['brown', 'braun~'], green: ['green', 'grün~'], red: ['red', 'rot~'], pink: ['pink', 'pink'], purple: ['purple', 'lila'], yellow: ['yellow', 'gelb~'] };
/** @type {[RegExp, string, RegExp][]} */
const CUT = [
  [/\b(baggy|baggies|loose|skater|balloon|puddle)\b/i, 'baggy', /pants/], [/\bwide|weite/i, 'wide leg', /pants/], [/\bbarrel|curved/i, 'barrel', /pants/], [/\bboot ?cut/i, 'bootcut', /pants/], [/\bflare/i, 'flared', /pants|skirts/],
  [/\b(bomber|puffer|varsity|biker|moto|racing|trucker|denim|track)\b/i, '', /jackets/], [/\bcropped?|boxy/i, 'cropped', /jackets|hoodies|tops/], [/\boversized?/i, 'oversized', /jackets|hoodies|tops/], [/\bzip/i, 'zip', /hoodies/],
];
/** @param {{ t: string, c: string, k: string, a?: string[], f: string[], v?: string }} i @param {string[]} [extra] weitere typische Wörter, falls sonst wenig bekannt ist
 *  @returns {{ en: string, de: string }} */
export function query(i, extra = []) {
  const kind = KIND[i.k] ?? ['', '', 'e'];
  /** @param {string} w */
  const bend = (w) => w.replace(/~$/, kind[2]);
  const marks = (i.a ?? []).slice(0, 2).map((p) => PATTERNS[p]).filter(Boolean);
  const hit = CUT.find(([re, , cats]) => cats.test(i.c) && re.test(i.t));
  let cut = hit ? hit[1] || (i.t.match(hit[0])?.[1] ?? '').toLowerCase() : '';
  if (i.v) cut = marks.length ? 'baggy' : 'super baggy';
  const known = `${marks.flat().join(' ')} ${cut} ${kind[0]}`.toLowerCase();
  const more = marks.length || cut ? [] : extra.filter((w) => !known.includes(w) && !(w in COLOR)).slice(0, 1);
  // Ohne Muster hilft die Farbe, mit Muster schließt sie zu viel aus
  const color = marks.length || !COLOR[i.f[0]] || (i.k === 'jeans' && i.f[0] === 'blue') ? null : COLOR[i.f[0]];
  /** @param {0 | 1} n */
  const build = (n) => [...new Set([color?.[n], ...marks.map((m) => m[n]), ...more, cut, kind[n]].filter(Boolean).map((w) => bend(String(w))).join(' ').split(' '))].join(' ');
  return { en: build(0), de: build(1) };
}
