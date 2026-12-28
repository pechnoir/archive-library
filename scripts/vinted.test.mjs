import test from 'node:test';
import assert from 'node:assert/strict';
import { fromLabel, fromLines, guess, priceIn, vintedItem } from './vinted.mjs';

test('Beschriftung einer Vinted-Karte', () => {
  assert.deepEqual(fromLabel('Baggy Jeans, weit, Marke: Southpole, Zustand: Sehr gut, Größe: L / 40, 18,00 €, 19,60 € inkl. Käuferschutz'), { name: 'Baggy Jeans, weit', brand: 'Southpole', size: 'L / 40', price: 19.6 });
  assert.deepEqual(fromLabel('Camo cargo, brand: Ecko Unltd., condition: Good, size: W32, €1,018.00, €1,070.90 includes Buyer Protection'), { name: 'Camo cargo', brand: 'Ecko Unltd.', size: 'W32', price: 1070.9 });
  assert.equal(fromLabel('irgendwas').name, '');
});
test('Preise und Textzeilen', () => {
  assert.equal(priceIn('1.250,50 €'), 1250.5); assert.equal(priceIn('12 €'), 12); assert.equal(priceIn('nichts'), 0);
  assert.deepEqual(fromLines(['24', 'Southpole', 'L · Gut', '18,00 €', '19,60 €', 'inkl.']), { brand: 'Southpole', size: 'L', price: 19.6, sold: false });
  assert.equal(fromLines(['Verkauft', 'M · Gut', '5,00 €']).brand, ''); assert.ok(fromLines(['Verkauft']).sold);
});
test('Nur echte Vinted-Artikel', () => {
  assert.deepEqual(vintedItem('https://www.vinted.de/items/123-baggy?referrer=x'), { vid: '123', url: 'https://www.vinted.de/items/123-baggy' });
  for (const u of ['https://www.vinted.de/member/5', 'https://vinted.de.evil.com/items/1', 'javascript:1', '/items/5']) assert.equal(vintedItem(u), null);
});
test('Art und Farbe raten', () => {
  const g = (n) => { const x = guess(n); return `${x.c} ${x.color}`; };
  assert.equal(g('Schwarze Lederjacke'), 'jackets black'); assert.equal(g('Baggy Jeans blau'), 'pants blue'); assert.equal(g('Kapuzenpulli grau'), 'hoodies grey');
  assert.equal(g('Rote Baggy Hose'), 'pants red');
  assert.equal(g('Strickjacke'), 'hoodies '); assert.equal(g('Denim Cargohose'), 'pants '); assert.equal(g('Wunderschön'), ' '); assert.equal(g('Karohemd rot'), 'tops red');
});
