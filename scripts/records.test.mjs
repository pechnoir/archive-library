import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, flatten, merge, stamp } from '../src/records.ts';

const own = (id, name, added = 1) => ({ id, name, c: 'pants', brand: '', size: '', color: '', price: 1, img: '', added });
const base = (closet = []) => ({ profile: { alpha: [], budget: 80 }, favs: [], fits: [], searches: [], taste: { styles: ['y2k'], up: [], down: [] }, closet });
const none = new Set(), id = (x) => x;
const names = (s) => s.closet.map((o) => o.name).sort();
/** Ein Abgleich beider Geräte in eine Richtung */
const pull = (dev, doc) => { const m = merge(stamp(dev.recs, flatten(dev.s, id), none, dev.now()).recs, doc); dev.s = apply(dev.s, m.recs, m.fresh, id); dev.recs = m.recs; return m; };

test('Zwei Geräte laufen zusammen', () => {
  let clock = 100; const now = () => ++clock;
  const a = { s: base([own('1', 'Hose'), own('2', 'Jacke')]), recs: {}, now }, b = { s: base([own('3', 'Tee')]), recs: {}, now };
  pull(a, {}); pull(b, a.recs); pull(a, b.recs);
  assert.deepEqual(names(a.s), ['Hose', 'Jacke', 'Tee']); assert.deepEqual(names(b.s), names(a.s));
  // Löschen hier, umbenennen dort
  a.s = { ...a.s, closet: a.s.closet.filter((o) => o.id !== '1') };
  b.s = { ...b.s, closet: b.s.closet.map((o) => (o.id === '2' ? { ...o, name: 'Lederjacke' } : o)), profile: { ...b.s.profile, budget: 50 } };
  pull(a, b.recs); pull(b, a.recs); pull(a, b.recs);
  assert.deepEqual(names(a.s), ['Lederjacke', 'Tee']); assert.deepEqual(names(b.s), names(a.s)); assert.equal(a.s.profile.budget, 50);
  assert.equal(pull(a, b.recs).ahead, false); assert.equal(pull(b, a.recs).fresh.length, 0);
});
test('Was noch auf Fotos wartet, gilt nicht als gelöscht', () => {
  const recs = { 'own:9': { t: 5, v: own('9', 'Neu') } };
  assert.equal(stamp(recs, flatten(base(), id), new Set(['own:9'])).recs['own:9'].v.name, 'Neu');
  assert.equal(stamp(recs, flatten(base(), id), none).recs['own:9'].v, undefined);
});
test('Überschriebener Stand holt sich die eigenen Änderungen zurück', () => {
  const a = stamp({}, flatten(base([own('1', 'A')]), id), none, 10).recs, b = stamp({}, flatten(base([own('2', 'B')]), id), none, 11).recs;
  const m = merge(a, b); // b hat a gerade überschrieben
  assert.ok(m.ahead); assert.ok(m.recs['own:1'].v && m.recs['own:2'].v);
});
