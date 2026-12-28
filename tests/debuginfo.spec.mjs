// PD-480: debug info for a bug report: names replaced (ids and @refs too), looks untouched, long text zipped and read back.
import { test, expect } from './helpers/app.mjs';
import { anonymize, buildBlob, encodeBlob, decodeBlob } from '../src/debuginfo.js';
const bag = { format: 'x', name: 'Ryans bag', roller: 'Thorn', sets: [{ id: 'thorn-s-axe', name: "Thorn's axe", terms: [{ count: 1, sides: 8, design: 'gold' }] }], designs: [{ id: 'gold', name: 'Gold', design: { name: 'Gold', metal: 'gold' } }, { id: 'red-one', name: 'Red one', design: { color: '#f00' } }],
  log: [{ roller: 'Thorn', set: "Thorn's axe", setId: 'thorn-s-axe', notation: '1d8@gold+1d6@red_one', total: '7' }], init: { rows: [{ name: 'Mira', total: 4 }], turn: 0, round: 1 }, hold: { players: ['Ann', { name: 'Zed' }] } };
test('@quick anonymize leaves no typed name, and keeps the look', () => {
  const a = anonymize(bag), t = JSON.stringify(a);
  for (const n of ['Ryan', 'Thorn', 'thorn', 'Mira', 'Ann', 'Zed', 'red_one', 'red-one']) expect(t, n).not.toContain(n);
  expect(a.designs[0].design).toEqual({ name: 'Design 1', metal: 'gold' });
  expect(a.sets[0].terms[0].design).toBe(a.designs[0].id); expect(a.log[0].setId).toBe(a.sets[0].id);
  expect(a.log[0].notation).toBe('1d8@design_1+1d6@design_2');
  expect(bag.designs[0].name).toBe('Gold');
});
test('@quick a long blob is zipped and reads back; something else is refused', async () => {
  const b = buildBlob({ bag: { ...bag, pad: 'ab'.repeat(50000) }, ui: {}, viewport: {}, build: {}, anon: false }), e = await encodeBlob(b);
  expect(e.compressed).toBe(true); expect(e.text.length).toBeLessThan(60000); expect(await decodeBlob(e.text)).toEqual(b);
  await expect(decodeBlob('{"a":1}')).rejects.toThrow();
});
