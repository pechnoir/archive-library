// Welche Hosen sind deutlich weiter als normale Wide-Leg- und Baggy-Schnitte?
//   'm' = die Maßtabelle belegt es · 'n' = der Shop nennt sie so, Maße fehlen
// Größe M, rundherum: normale Hosen haben etwa 46–50 cm Saum, Wide Leg und Baggy 56–64 cm. Der Oberschenkel liegt bei 60–72 cm.
export const HEM = 66, THIGH = 76;
const NAME = /\b(supp?er|ultra|mega|extra|hella|giant|insane(ly)?|huge)[\s-]*(baggy|wide|loose)\b|\bx-?tra[\s-]*(wide|monster)\b|\bmonster fit\b|\bbig boy (jeans|pants?|cords?|denim)\b|\bjnco\b|\bmammoth\b/i;
const TIGHT = /skinny|slim|legging|stacked|capri|culotte|cropped/i;
const FLARE = /flare|bootcut|boot cut|bell.?bottom|kick/i;
/** Saum aus dem Text, z. B. „38" leg opening“, als Umfang in cm (gerundete Zoll, daher 3 cm Spielraum) */
const opening = (t) => {
  const m = t.match(/\b(\d\d(?:\.\d)?)\s*(?:"|”|″|''|inch(?:es)?|in\.)\s*(?:wide\s*)?(?:bottom\s*)?(?:leg\s*)?(?:opening|hem|bottoms?)\b/i);
  return m ? +m[1] * 2.54 : 0;
};
/** @param {string} title @param {string} sub @param {string} html @param {Record<string, number[]>=} m */
export function mega(title, sub, html, m) {
  if (sub === 'shorts' || TIGHT.test(title)) return undefined;
  const text = String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/&quot;|&#34;|&rdquo;|&Prime;/g, '"').replace(/&nbsp;|\s+/g, ' ');
  const flare = FLARE.test(title);
  const size = m && ['M', 'W32', 'L', 'W31', 'W33', 'W34', 'S'].find((z) => m[z] && (m[z][2] || m[z][3]));
  if (size) {
    const [, hip, t, h, long] = m[size];
    if (long && long < 92) return undefined; // Culottes sind weit, aber kein Baggy, das über den Schuh fällt
    const hem = h > 90 ? 0 : h; // so weit ist keine Hose, da steht die Länge in der falschen Spalte
    const thigh = hip && t > hip * 0.74 ? 0 : t; // weiter als die Hüfte geht nicht, da ist die Tabelle verrutscht
    const plus = /^(L|W3[34])$/.test(size) ? 2 : size === 'S' ? -2 : 0;
    // Eine Schlaghose hat viel Saum, ist oben aber eng. Weit ist sie nur mit weitem Oberschenkel.
    if (thigh >= THIGH + plus || (hem >= HEM + plus && (thigh ? thigh >= 64 : !flare))) return 'm';
    // Nennt der Shop sie riesig, die Tabelle zeigt aber einen normalen Schnitt, zählt die Tabelle
    if (hem && hem < 54 && thigh < 70) return undefined;
  }
  if (!flare && opening(`${title} ${text}`) >= HEM - 3) return 'm';
  return !flare && (NAME.test(title) || NAME.test(text.slice(0, 600))) ? 'n' : undefined;
}
