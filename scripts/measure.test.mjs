import test from 'node:test';
import assert from 'node:assert/strict';
import { measures } from './measure.mjs';

const table = (rows) => `<table>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
test('Größen links', () => {
  assert.deepEqual(measures(table([['Size(cm)', 'Outseam', 'Waist', 'Hips', 'Leg Opening'], ['S', '108', '74', '96', '49']]), 'pants'), { S: [74, 96, 0, 49, 108] });
  assert.deepEqual(measures(table([['Größe', 'Brust (cm)', 'Länge (cm)', 'Ärmel (cm)', 'Empfohlene Größe'], ['M', '124', '70,5', '24', '160-170 cm']]), 'tops'), { M: [124, 71] });
});
test('Größen oben, liegend gemessen', () => {
  assert.deepEqual(measures(table([['Size', '30"', '32"'], ['Waist', '84', '88'], ['Total length', '111', '112'], ['1/2 Leg opening', '20,5', '21,5']]), 'pants'), { W30: [84, 0, 0, 41, 111], W32: [88, 0, 0, 43, 112] });
  assert.deepEqual(measures(table([['', 'S', 'M'], ['Breite', '54 cm / 21.5 in', '57 cm / 22.5 in'], ['Länge', '69 cm / 27 in', '71 cm / 28 in']]), 'tops'), { S: [108, 69], M: [114, 71] });
});
test('Zoll und Doppelspalten', () => {
  assert.deepEqual(measures(table([['', 'S', 'M'], ['RISE (in.)', '14', '14.25'], ['THIGH (in.)', '24', '25'], ['INSEAM (in.)', '31', '31'], ['LEG OPENING (in.)', '9.2', '9.8']]), 'pants'), { S: [0, 0, 61, 47, 114], M: [0, 0, 64, 50, 115] });
  assert.deepEqual(measures(table([['SIZE', 'Waist', 'Leg Opening', 'Length'], ['CM', 'IN', 'CM', 'IN', 'CM', 'IN'], ['M', '78', '30.71', '54.8', '21.57', '112', '44.09']]), 'pants'), { M: [78, 0, 0, 55, 112] });
});
test('Fließtext', () => {
  assert.deepEqual(measures('<p>Dimensions(cm)</p><p>Waist 1/2: 37(S), 39(M)<br>Total length: 111(S), 112(M)<br>Leg opening 1/2: 28(S), 29(M)</p>', 'pants'), { S: [74, 0, 0, 56, 111], M: [78, 0, 0, 58, 112] });
  assert.equal(measures('<p>Model is 186 cm and wears size L</p>', 'pants'), undefined);
});
