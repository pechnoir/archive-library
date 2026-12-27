import test from 'node:test';
import assert from 'node:assert/strict';
import { patternTags } from './normalize.mjs';
import { mega } from './mega.mjs';
import { query } from './query.mjs';

test('Muster aus Titel, Tags und Beschreibung', () => {
  for (const [title, tags, text, want] of [
    ['Double Waist Camo Cargo Pants', [], '', ['camo']], ['Plaid Patchwork Cinch Back Baggy Jeans', [], '', ['plaid', 'patchwork']], ['Super Stripey Barrel Trousers', [], '', ['stripe']],
    ['Black Pinstripe Pants', [], '', ['pinstripe']], ['Wide Leg Jeans', ['Checked', 'cotton'], '', ['plaid']], ['Baggy Jeans', ['camo', 'plaid', 'leopard', 'flame'], '', []],
    ['Baggy Pants', [], 'With an all over look, camouflage print and pockets', ['camo']], ['Cord Lock Cargo Pants', [], '', []], ['Crossbody Bag', [], '', []], ['Lace-Up Jeans', [], '', []], ['Plain Black Jeans', [], '', []],
  ]) assert.deepEqual(patternTags(title, tags, text), want, title);
});
test('Mega Baggy: Maße vor Namen', () => {
  const m = (thigh, hem, hip = 110) => ({ M: [78, hip, thigh, hem, 108] });
  assert.equal(mega('Washed Jeans', 'jeans', '', m(0, 70)), 'm');
  assert.equal(mega('Barrel Jeans', 'jeans', '', m(78, 44)), 'm');
  assert.equal(mega('Wide Leg Jeans', 'jeans', '', m(66, 58)), undefined, 'normale Wide Leg');
  assert.equal(mega('Flare Jeans', 'jeans', '', m(0, 70)), undefined, 'Schlaghose ist nicht baggy');
  assert.equal(mega('Super Baggy Jeans', 'jeans', '', m(62, 48)), undefined, 'Tabelle widerlegt den Namen');
  assert.equal(mega('Ripped Jeans', 'jeans', '', m(105, 60, 103)), undefined, 'verrutschte Tabelle');
  assert.equal(mega('Pleated Pants', 'trousers', '', { M: [80, 104, 83, 81, 66] }), undefined, 'Culotte');
  assert.equal(mega('Letter Pants', 'trousers', '', { M: [110, 136, 0, 100, 0] }), undefined, 'Länge in der Saum-Spalte');
  assert.equal(mega('Doom Pant', 'trousers', 'extra wide leg pant with a 38" leg opening', undefined), 'm');
  assert.equal(mega('Ultra Baggy Denim - Blue', 'jeans', '', undefined), 'n');
  assert.equal(mega('x-tra MONSTER Cord BLACK', 'trousers', '', undefined), 'n');
  assert.equal(mega('x-tra BAGGY Denim', 'jeans', '', undefined), undefined, 'Homeboys normaler Baggy-Schnitt');
  assert.equal(mega('Monster High Denim', 'jeans', '', undefined), undefined);
  assert.equal(mega('Ultra Low Rise Flare Jeans', 'jeans', '', undefined), undefined);
  assert.equal(mega('Super Baggy Jorts', 'shorts', '', undefined), undefined);
});
test('Gebraucht-Suche enthält das Muster', () => {
  const q = (t, c, k, a, f = [], v) => query({ t, c, k, a, f, v });
  assert.deepEqual(q('Plaid Baggy Jeans', 'pants', 'jeans', ['plaid'], ['red']), { en: 'plaid baggy jeans', de: 'karierte baggy jeans' });
  assert.deepEqual(q('Camo Cargo Pants', 'pants', 'cargo', ['camo'], ['green'], 'm'), { en: 'camo baggy cargo pants', de: 'camouflage baggy cargohose' });
  assert.deepEqual(q('Checked Shirt', 'tops', 'shirts', ['plaid']), { en: 'plaid shirt', de: 'kariertes hemd' });
  assert.deepEqual(q('Striped Zip Hoodie', 'hoodies', 'hoodies', ['stripe']), { en: 'striped zip hoodie', de: 'gestreifter zip hoodie' });
  assert.deepEqual(q('Washed Jeans', 'pants', 'jeans', undefined, ['black'], 'n'), { en: 'black super baggy jeans', de: 'schwarze super baggy jeans' });
  assert.deepEqual(q('Leather Biker Jacket', 'jackets', 'jackets', ['leather']), { en: 'leather biker jacket', de: 'leder biker jacke' });
});
