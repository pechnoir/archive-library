import test from 'node:test';
import assert from 'node:assert/strict';
import { agents, landed, parseGoods, zh } from './taobao.mjs';

test('Taobao-Links erkennen', () => {
  const t = { site: 'taobao', id: '807265176891', url: 'https://item.taobao.com/item.htm?id=807265176891' };
  assert.deepEqual(parseGoods('【淘宝】超宽松 https://item.taobao.com/item.htm?spm=a1z.1&id=807265176891&skuId=5 点击链接'), t);
  assert.equal(parseGoods('https://detail.tmall.com/item.htm?id=123').site, 'tmall');
  assert.equal(parseGoods('https://detail.1688.com/offer/998877.html?x=1').id, '998877');
  assert.equal(parseGoods('https://weidian.com/item.html?itemID=4455').site, 'weidian');
  assert.equal(parseGoods('https://e.tb.cn/h.abc?tk=1'), 'short');
  assert.equal(parseGoods('https://evil.com/item.htm?id=1'), null);
  assert.equal(parseGoods('https://nottaobao.com/item.htm?id=1'), null);
  for (const a of agents(t).slice(0, 2)) assert.deepEqual(parseGoods(a.url), t, a.name);
  assert.ok(agents(t).every((a) => !/invite|partner|member|promo/i.test(a.url)));
});
test('Endpreis nach zoll.de', () => {
  const base = { price: 200, local: 0, fee: 0, kg: 1, perKg: 100, kinds: 1, rate: 0.1 };
  const r = landed(base);
  assert.equal(r.duty, 3); assert.equal(r.handling, 2);
  assert.equal(r.vat.toFixed(2), '6.27'); assert.equal(r.total.toFixed(2), '41.27');
  // 4 Paar Socken, Plüschtier, Ladekabel: 9 € Zoll und 6 € Pauschale (Beispiel von zoll.de)
  const z = landed({ ...base, kinds: 3 }); assert.deepEqual([z.duty, z.handling], [9, 6]);
  assert.equal(landed({ ...base, price: 2000 }).duty.toFixed(2), '25.20');
});
test('Chinesische Suchworte', () => {
  assert.equal(zh({ t: 'Camo Cargo Pants', c: 'pants', k: 'cargo', g: 'm', a: ['camo'], f: ['green'], v: 'm' }), '迷彩 超宽松 工装裤 男');
  assert.equal(zh({ t: 'Wide Leg Jeans', c: 'pants', k: 'jeans', g: 'u', f: ['blue'] }), '阔腿 牛仔裤');
  assert.equal(zh({ t: 'Boxy Hoodie', c: 'hoodies', k: 'hoodies', g: 'w', f: ['black'] }), '黑色 oversize 连帽卫衣 女');
});
