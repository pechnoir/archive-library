import test from 'node:test';
import assert from 'node:assert/strict';
import { parseShare, safeUrl, siteOf } from './finds.mjs';

test('Geteilte Links', () => {
  assert.deepEqual(parseShare('Schau dir das an: https://www.vinted.de/items/512345-southpole-baggy-jeans?referrer=x.'), { url: 'https://www.vinted.de/items/512345-southpole-baggy-jeans?referrer=x', name: 'Southpole baggy jeans' });
  assert.equal(parseShare('https://www.kleinanzeigen.de/s-anzeige/ecko-lederjacke-xl/29876-160-3331').name, 'Ecko lederjacke xl');
  assert.deepEqual(parseShare('https://www.sellpy.de/item/AbC123').name, '');
  assert.deepEqual(parseShare('nur text'), { url: '', name: '' });
});
test('Plattform und sichere Links', () => {
  assert.equal(siteOf('https://www.vinted.de/items/1'), 'Vinted');
  assert.equal(siteOf('https://vinted.de.evil.com/'), 'vinted.de.evil.com');
  assert.equal(siteOf('https://www.vinted.co.uk/'), 'Vinted');
  assert.equal(siteOf('https://shop.example.com/a'), 'shop.example.com');
  assert.equal(safeUrl('javascript:alert(1)'), null);
});
