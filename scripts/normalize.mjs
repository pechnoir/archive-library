const U = (t) => String(t ?? '').toUpperCase().trim();

const BLOCK = /gift ?card|geschenk|gutschein|e-?voucher|insurance|sample|\bbundle\b|vinyl|\bcd\b|poster|teppich|rug\b|grinder|lube|dildo|vibrat|bondage|strap.?on|better sex|gag\b|paddle|\bsex|thong|bikini|swim|brief|boxer|underwear|lingerie|\bbra\b|bralette|panties|iphone|phone case|\bcase\b|sticker|patch(es)?$|\bpin\b|candle|makeup|beauty|lipstick|mug|cup\b|cushion|blanket|decke\b|towel|kids|toddler|youth|\bbaby grow|\d+-\d+ ?(years|yrs)|\bboys\b|\bgirls\b(?! club)|perfume|parfum|keychain|key ring|mystery box|charm\b|badge|vulva|tax\b|shipping|lighter|feuerzeug|ashtray|aschenbecher|incense|figure|plush toy|\bdog\b.*(coat|collar|hoodie -)|best friend dog|eye mask|drinkwear|mystery|mouthguard|schlüsselband|lanyard|skateboard|\bdeck\b|laces|insoles|stocking|suspender|garter|harness/i;

// Reihenfolge zählt: spezifisch vor allgemein
const CATS = [
  ['shoes', 'shoes', /\b(sneakers?|trainers?|shoes?|footwear|boots?(?![ -]?cut)|booties|loafers?|mary janes?|heels?|sandals?|slides|clogs|creepers|platforms|high tops?|schuhe?)\b(?!.*(sock|shirt|\btee\b|hoodie|jacket|pants|jeans|shorts|sweat))|foot ?wear/i],
  ['acc', 'bags', /\b(bags?|backpacks?|rucksack|tote|wallets?|purse|tasche)\b(?!.*\b(t-?shirts?|tees?|hoodie|jackets?|jeans|pants?|trousers|shorts|jorts|sweat\w*|skirt|dress|top|longsleeve|shirt|sweater|jumper|cardigan|corset|bodysuit|leggings)\b)/i],
  ['acc', 'belts', /\b(belts?|gürtel)\b(?!.*\b(t-?shirts?|tees?|hoodie|jackets?|jeans|pants?|trousers|shorts|jorts|sweat\w*|skirt|dress|top|longsleeve|shirt|sweater|jumper|cardigan|corset|bodysuit|leggings)\b)/i],
  ['acc', 'head', /\b(caps?|beanies?|hats?|trucker|headwear|hut|mütze|balaclava|visor|headband|ushanka)\b(?!.*(sleeve|tee|jacket|hoodie|shirt))/i],
  ['acc', 'jewelry', /\b(necklaces?|rings?|earrings?|bracelets?|chains?|pendant|jewell?ery|choker|brosche|cuff|hair clips?|hair claw|hair pins?)\b(?!.*(jeans|pants?\b|bag|jacket|hood|tee|shirt|shorts|skirt|dress|top|sleeve|sweater))/i],
  ['acc', 'eyewear', /\b(sunglasses|shades|goggles|brille)\b/i],
  ['acc', 'other', /\b(gloves?|scarf|scarves|ties?$|socks?|tights|arm ?warmers?|leg ?warmers?|ear ?muffs?|handschuhe|schal|accessoires?|accessor(y|ies))\b(?!.*(jeans|pants|dress|\btop|blouse|shirt|hoodie|sweater))/i],
  ['pants', 'shorts', /\b(shorts?|jorts?|bermudas?|\w*shorts)\b(?!.?sleeve|.*\b(tee|t-shirt|shirt|top)\b)/i],
  ['skirts', 'skirts', /\b(skirts?|skorts?|minirock|faltenrock)\b/i],
  ['skirts', 'dresses', /\b(dress(es)?|kleid|jumpsuits?|rompers?|playsuit|one piece|catsuit)\b(?!.*shirt)/i],
  ['pants', 'cargo', /\b(cargos?|parachute|utility pants?|carpenter|workwear pants?)\b(?!.*(skirt|jacket|shirt|vest|hoodie))/i],
  ['pants', 'jogger', /\b(joggers?|sweat ?pants?|jogginghose|track ?pants?|track ?bottoms?|tracksuit bottoms?|baggy sweats)\b/i],
  ['pants', 'jeans', /\b(jeans?|denim pants?|jnco)\b(?!.*(jacket|shirt))|^denim$/i],
  ['pants', 'trousers', /\b(pants?|trousers?|hosen?|leggings?|flares|chinos?|bottoms?|slacks|overalls?|dungarees)\b/i],
  ['jackets', 'jackets', /\b(jackets?|coats?|outerwear|puffer|bomber|windbreaker|parka|blazer|gilet|anorak|trench|fleece|shacket|track ?tops?|tracksuit tops?|trackjacket|jacke|mantel|waistcoat|varsity)\b/i],
  ['hoodies', 'hoodies', /\b(hoodies?|zip.?up|zip.?hood\w*|hooded|hood|kapuzen\w*)\b/i],
  ['hoodies', 'sweats', /\b(sweatshirts?|sweater|crewnecks?|jumpers?|pullover|half zip|quarter zip|sweats?)\b(?!.*(knit|cardigan|vest))/i],
  ['hoodies', 'knit', /\b(knit\w*|cardigans?|strick\w*|turtlenecks?|sweater vests?|v-necks?)\b/i],
  ['tops', 'longsleeves', /\b(long ?-?sleeves?|longsleeves?|langarm)\b/i],
  ['tops', 'jerseys', /\b(jerseys?|trikot|rugby|football shirt)\b/i],
  ['tops', 'crop', /\b(crop\w*|baby tee|corset|cami|halter\w*|tube tops?|bandeau|off.shoulder|bodysuits?|bustier)\b/i],
  ['tops', 'tees', /\b(t-?shirts?|tees?|tank ?tops?|tanks?|muscle|vests?|singlet|top|raglan)\b/i],
  ['tops', 'shirts', /\b(shirts?|hemd|blouses?|flannel|polos?|button.?up)\b/i],
  ['tops', 'tees', /\btops\b/i],
];
export function categorize(title, type) {
  // Der Titel ist verlässlicher als der Shop-Typ, der oft nur „Clothing“ sagt.
  const clean = title.replace(/\s(with|mit|in)\s.*$/i, '');
  // Das letzte Substantiv entscheidet („Denim Jacket“, „Jeans Belt“)
  const hits = CATS.filter(([, , re]) => re.test(clean));
  if (hits.length) return hits[0].slice(0, 2);
  const byType = CATS.find(([, , re]) => re.test(type));
  return byType ? byType.slice(0, 2) : null;
}
export const blocked = (title, type) => BLOCK.test(title) || BLOCK.test(type) || /^-X-/.test(type);

const STYLES = [
  ['baggy', /\b(baggy|baggies|wide.?leg|wide|ultra wide|loose|balloon|barrel|oversized (jeans|pants)|super.?baggy|parachute|colossus|skater|relaxed|jnco|puddle|monster)\b/i],
  ['opium', /\b(opium|archive|avant|waxed|wax|leather|distressed|deconstruct\w*|asymmetr\w*|sculpted|vamp\w*|goth\w*|studded|double.?waist|raw.?edge|mohair|destroyed)\b/i],
  ['y2k', /\b(y2k|2000s?|00s|rhinestones?|strass|low.?rise|velour|baby tee|butterfly|star|trucker|flare[ds]?|bootcut|airbrush|tribal|juicy|mcbling|capri|halter\w*|sword|wings?|tattoo|glitter)\b/i],
  ['cyber', /\b(cyber\w*|futur\w*|techwear|tech|metallic|chrome|silver|reflect\w*|mesh|moto\w*|racing|racer|biker|matrix|alien|hologra\w*|panel(led|ed)?)\b/i],
  ['rave', /\b(rave\w*|techno|club\w*|festival|afterhour|acid|neon|uv|afterparty|hardstyle|bass)\b/i],
  ['grunge', /\b(grunge|plaid|check(ed)?|flannel|stripe[ds]?|ripped|washed|skull|punk|mesh|safety pin|fringe|shredded|spider|barbed|emo)\b/i],
  ['utility', /\b(cargos?|utility|workwear|carpenter|camo\w*|military|army|tactical|pockets?|fireman|carhartt|dickies)\b/i],
  ['sport', /\b(track\w*|jersey|trikot|football|rugby|varsity|nylon|windbreaker|shell|adidas|nike|fila|ellesse|umbro|kappa|asics|puma)\b/i],
];
export const styleTags = (text, base, tags = []) => {
  const out = new Set(base);
  for (const [id, re] of STYLES) {
    // Shop-Tags sind verrauscht: dort zählt nur das wörtliche Stil-Stichwort
    if (re.test(text) || tags.some((t) => new RegExp(`\\b${id}\\b`, 'i').test(t))) out.add(id);
  }
  return [...out];
};

// Muster und Materialien, auffälligste zuerst. Steuert Ähnlichkeit und Gebraucht-Suche.
const PATTERNS = [
  ['camo', /\b(camo\w*|tarn\w*|realtree)\b/i], ['plaid', /\b(plaids?|tartan|check(s|ed|ered)?(?! (out|in|size))|gingham|karo|kariert\w*|buffalo check|flannel)\b/i],
  ['leopard', /\b(leopard|cheetah|leo|jaguar)\b/i], ['zebra', /\bzebra\b/i], ['snake', /\b(snake(skin)?|python|croc\w*)\b/i], ['cow', /\bcow\b/i],
  ['pinstripe', /\bpin.?strip\w*/i], ['stripe', /\b(strip(e|es|ed|ey|y)|gestreift\w*|streifen)\b/i], ['argyle', /\bargyle\b/i], ['polka', /\b(polka|dots?|dotted)\b/i],
  ['flame', /\b(flam(e|es|ed|ing)|fire|flammen)\b/i], ['tribal', /\btribal\b/i], ['skull', /\b(skulls?|skeleton|bones?|totenkopf)\b/i], ['star', /\b(stars?|starry|stern\w*)\b(?! wars)/i],
  ['cross', /\b(cross(es)?|kreuz)\b(?![- ]?(body|back|strap|over|waist))/i], ['wings', /\b(wings?|angel)\b/i], ['dragon', /\bdragons?\b/i], ['spider', /\b(spider\w*|cobweb)\b/i], ['butterfly', /\bbutterfl\w+/i], ['heart', /\bhearts?\b/i], ['floral', /\b(floral|flowers?|roses?)\b(?! gold)/i],
  ['tiedye', /\b(tie.?dye\w*|batik)\b/i], ['patchwork', /\bpatch.?work\w*/i], ['graffiti', /\bgraffiti\b/i],
  ['rhinestone', /\b(rhinestones?|strass|crystals?|diamante|bling)\b/i], ['embroidered', /\b(embroider\w+|bestickt\w*)\b/i], ['studded', /\b(stud(s|ded)?|nieten|spiked?)\b/i], ['ripped', /\b(ripped|distressed|destroyed|shredded)\b/i],
  ['leather', /\b(leather|pu|leder|suede)\b/i], ['corduroy', /\b(cord|corduroy|cords)\b(?! ?lock)/i], ['velour', /\b(velou?r|velvet)\b/i], ['fur', /\b(fur|fluffy|sherpa|mohair)\b/i], ['mesh', /\b(mesh|fishnet)\b/i], ['lace', /\blace\b(?![- ]?up)/i], ['waxed', /\b(wax(ed)?|coated)\b/i], ['nylon', /\bnylon\b/i],
];
const LOUD = 24; // so viele davon (von vorn) sind echte Muster und Motive
/** Muster eines Teils: erst der Titel, sonst Tags und Farbname, zuletzt der Anfang der Beschreibung */
export function patternTags(title, tags = [], text = '') {
  const find = (t, list = PATTERNS) => list.filter(([, re]) => re.test(t)).map(([p]) => p);
  let out = find(title);
  const loud = new Set(PATTERNS.slice(0, LOUD).map(([p]) => p));
  if (!out.some((p) => loud.has(p))) {
    const t = tags.filter((x) => x.length < 30);
    // Mehr als zwei Motive in den Tags heißt: Suchmaschinen-Tags, kein Hinweis aufs Teil
    const more = find(t.join(' | '), PATTERNS.slice(0, 13));
    if (more.length && more.length <= 2) out = [...more, ...out];
    else if (!more.length) {
      const d = String(text).match(/\b(camo\w*|plaid|leopard|zebra|stripe[ds]?|pinstripe|tribal|flame)\b[- ](all.?over |allover )?(print|pattern|denim|fabric|motif|graphic|design)/i);
      if (d) out = [...find(d[1], PATTERNS.slice(0, 13)), ...out];
    }
  }
  if (out.includes('pinstripe')) out = out.filter((p) => p !== 'stripe');
  return [...new Set(out)].slice(0, 3);
}

const COLORS = [
  ['black', /black|schwarz|noir|onyx|charcoal|jet\b/i], ['grey', /gr[ea]y|grau|silver|silber|ash\b|stone|anthra|slate/i],
  ['white', /white|weiß|weiss|cream|ivory|ecru|bone|off.?white|oatmeal/i], ['blue', /blue|blau|navy|indigo|denim|cobalt|teal|acid wash/i],
  ['brown', /brown|braun|mocha|coffee|chocolate|tan\b|beige|khaki|sand\b|camel|mud\b|rust/i], ['green', /green|grün|olive|army|camo|sage|mint/i],
  ['red', /\bred\b|\brot\b|burgundy|wine|maroon|crimson|bordeaux|cherry/i], ['pink', /pink|rosa|rose\b|fuchsia|magenta/i],
  ['purple', /purple|lila|violet|lavender/i], ['yellow', /yellow|gelb|orange|gold|mustard/i],
];
export const colorTags = (text) => COLORS.filter(([, re]) => re.test(text)).map(([c]) => c);

export function genderOf(p, fallback) {
  const t = `${p.product_type} ${p.handle.replace(/-/g, ' ')} ${p.title} ${p.tags.filter((x) => x.length < 40).join(' ')}`.toLowerCase();
  if (/unisex/.test(t)) return 'u';
  const w = /\b(women'?s?|wom|womens\w*|ladies|lady|damen|frauen|female)\b|gender[-:_]women/.test(t);
  const m = /\b(men'?s?|man|herren|männer|male)\b|gender[-:_]men/.test(t.replace(/women/g, ''));
  if (w && m) return 'u';
  return w ? 'w' : m ? 'm' : fallback;
}

const ALPHA = { XXS: 'XXS', '2XS': 'XXS', XS: 'XS', S: 'S', SMALL: 'S', M: 'M', MEDIUM: 'M', L: 'L', LARGE: 'L', XL: 'XL', XXL: 'XXL', '2XL': 'XXL', XXXL: '3XL', '3XL': '3XL', '4XL': '4XL', XXXXL: '4XL', '1X': 'XL', '2X': 'XXL', '3X': '3XL', 'X-SMALL': 'XS', 'XX-SMALL': 'XXS', 'X-LARGE': 'XL', 'XX-LARGE': 'XXL', 'XXX-LARGE': '3XL' };
const UKDRESS = { 4: 'XXS', 6: 'XS', 8: 'S', 10: 'M', 12: 'L', 14: 'XL', 16: 'XXL', 18: '3XL', 20: '4XL' };
/** Rohgröße → Liste normierter Größen: "M", "W32", "EU42", "OS" */
export function normSize(raw, cat, shoes, gender) {
  const t = U(raw).replace(/\(.*?\)/g, '').replace(/^F\.(?=\d?X*[SML]$)/, '').replace(/["”″]/g, '').trim();
  if (!t) return [];
  if (/^(ONE ?-?SIZE.*|OS|ONE|O\/S|ONESIZE|UNISEX|UNIVERSAL|DEFAULT TITLE|TAILLE UNIQUE|STANDARD|FREE( SIZE)?|EINHEITSGRÖSSE)$/.test(t)) return ['OS'];
  if (cat === 'shoes') {
    let m = t.match(/EU ?(\d{2}(?:[.,]5)?)/) || t.match(/^(3[4-9]|4[0-9])(?:[.,]5)?$/);
    if (m) return ['EU' + Math.floor(parseFloat((m[1]).replace(',', '.')))];
    m = t.match(/UK ?(\d{1,2}(?:\.5)?)/) || (shoes === 'ukw' && t.match(/^(\d{1,2}(?:\.5)?)$/));
    if (m) return ['EU' + Math.floor(+m[1] + 33)];
    m = t.match(/(?:US ?)?(\d{1,2}(?:\.5)?)$/);
    if (m && +m[1] <= 15) return ['EU' + Math.floor(+m[1] + (gender === 'w' ? 30.5 : 33))];
    return [];
  }
  if (cat === 'pants') {
    const m = t.match(/^W ?(\d{2})/) || t.match(/^(\d{2})(?:\s*[/X]\s*L?\d{2})?(?: ?INCH)?$/);
    if (m && +m[1] >= 23 && +m[1] <= 46) return ['W' + m[1]];
  }
  if (cat === 'acc' && /\d{2,3} ?CM/.test(t)) return ['OS'];
  if (ALPHA[t]) return [ALPHA[t]];
  const parts = t.split(/\s*[/-]\s*/).map((x) => ALPHA[x]).filter(Boolean);
  if (parts.length) return parts;
  const uk = t.match(/^(?:UK ?)?(\d{1,2})$/);
  if (uk && UKDRESS[uk[1]]) return [UKDRESS[uk[1]]];
  if (/^[123]$/.test(t)) return [['S', 'M', 'L'][t - 1]];
  const lead = t.match(/^(XXS|XS|S|M|L|XL|XXL|2XL|3XL)\b/);
  return lead ? [ALPHA[lead[1]]] : [];
}
/** Vintage-Einzelstücke tragen die Größe nur im Titel */
export function sizeFromTitle(title, cat) {
  const w = title.match(/\b(\d{2})W\b/) || title.match(/\b(?:W ?)?(\d{2})\s*(?:"|W\b|x|\/)?\s*(?:L ?\d{2}|x ?\d{2}|\d{2}L)/i) || title.match(/\bW ?(\d{2})\b/);
  if ((cat === 'pants' || /UK \d/.test(title)) && w && +w[1] >= 23 && +w[1] <= 46) return ['W' + w[1]];
  const m = title.match(/(?:^|[\s(-])(XXS|XS|XXXL|XXL|XL|2XL|3XL|4XL|SMALL|MEDIUM|LARGE|S|M|L)(?=$|[\s)])/gi);
  if (!m) return [];
  const t = U(m[m.length - 1]).replace(/^[(-]/, '').trim();
  return ALPHA[t] ? [ALPHA[t]] : [];
}
