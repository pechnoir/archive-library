import test from 'node:test';
import assert from 'node:assert/strict';
import { blocked, categorize, genderOf, normSize, sizeFromTitle, styleTags } from './normalize.mjs';

test('Größen', () => {
  for (const [raw, cat, shoes, g, want] of [
    ['Medium', 'tops', , 'u', ['M']], ['2XL', 'tops', , 'u', ['XXL']], ['S/M', 'acc', , 'u', ['S', 'M']], ['L (Pre-order)', 'tops', , 'u', ['L']],
    ['W32 / L34', 'pants', , 'm', ['W32']], ['F.2XL', 'tops', , 'u', ['XXL']], ['F.S', 'pants', , 'u', ['S']], ['26"', 'pants', , 'w', ['W26']], ['W24 L30', 'pants', , 'w', ['W24']],
    ['EU 42.5 / US 9', 'shoes', , 'u', ['EU42']], ['UK 6', 'shoes', 'ukw', 'w', ['EU39']], ['9', 'shoes', 'us', 'u', ['EU42']],
    ['UK 10', 'skirts', , 'w', ['M']], ['One size', 'acc', , 'u', ['OS']], ['110cm', 'acc', , 'u', ['OS']], ['2', 'jackets', , 'u', ['M']], ['Quatsch', 'tops', , 'u', []],
  ]) assert.deepEqual(normSize(raw, cat, shoes, g), want, raw);
});
test('Größe aus Vintage-Titeln', () => {
  assert.deepEqual(sizeFromTitle('Carhartt Carpenter Jeans - 36W 31L Blue Cotton', 'pants'), ['W36']);
  assert.deepEqual(sizeFromTitle('True Religion Flared Jeans - 24W UK 2 Acid Wash', 'pants'), ['W24']);
  assert.deepEqual(sizeFromTitle('Diesel Mens Tapered Jeans W34 L28 Grey Cotton', 'pants'), ['W34']);
  assert.deepEqual(sizeFromTitle('Fila Mens Tracksuit Top Jacket Small Navy', 'jackets'), ['S']);
});
test('Kategorien', () => {
  for (const [title, type, want] of [
    ['Fireman Clasp Baggy Barrel Jeans', 'Jeans', 'jeans'], ['Camo Baggy Flare Cargo Pants', 'Pants', 'cargo'], ['Faux Suede Rivet Belt Shorts', '', 'shorts'],
    ['Anchor Rose Boot Cut Sweatpants', '', 'jogger'], ['Drift Dress Shirt', 'Hemden', 'shirts'], ['Oversized Distressed Trucker Jacket', '', 'jackets'],
    ['D3 OG Blue', 'Shoes', 'shoes'], ['DC Shoes T-Shirt - Large Black', 't-shirt', 'tees'], ['Reverse belt pant', '', 'trousers'], ['Rhinestone Skull Zip Up Hoodie', '', 'hoodies'], ['Nestapa Tie Waist Midi Skirt in Black', '', 'skirts'], ['Vintage Star Belt - Black', '', 'belts'],
  ]) assert.equal(categorize(title, type)?.[1], want, title);
});
test('Aussortiert', () => {
  assert.ok(blocked('Gift Card', '')); assert.ok(blocked('Irgendwas', '-X-GIFTS-FUN')); assert.ok(blocked('Tee 7-8 Years', ''));
  assert.ok(!blocked('Super Baggy Jeans', 'Jeans'));
});
test('Schnitt und Stil', () => {
  const p = (o) => ({ product_type: '', handle: '', title: '', tags: [], ...o });
  assert.equal(genderOf(p({ product_type: 'Jeans | Men' }), 'u'), 'm');
  assert.equal(genderOf(p({ product_type: 'Jeans | Women' }), 'u'), 'w');
  assert.equal(genderOf(p({ title: 'Mens and Womens Tee' }), 'm'), 'u');
  assert.deepEqual(styleTags('Super Baggy Cargo', ['china']).sort(), ['baggy', 'china', 'utility']);
});
