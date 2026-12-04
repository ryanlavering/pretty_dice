// The 6/9 mark style (dot "6." default, underline, none): default dot, saved as numbers.mark in the design JSON, the old boolean numbers.underline still loads (true -> underline, false -> none), none draws neither.
import { test, expect } from './helpers/app.mjs';

test('@quick 6/9 mark style: default dot, JSON round trip, old boolean loads, none draws neither dot nor underline', async ({ app }) => {
  test.setTimeout(180_000);
  await app.open({ query: 'oddball' });
  const r = await app.run(async pd => {
    const out = {}; out.def = pd.state.numMark; out.json = pd.designToJSON().numbers.mark;
    pd.state.shape = 'd10'; pd.state.notation = 'd10';
    const boxes = async () => { await pd.buildDice(); const at = pd.dice[0].atlas; return { keep: at.info.map(i => (i.keep || []).reduce((s, k) => s + (k.b - k.t), 0)), diag: at.info.map(i => i.halfDiag) }; };
    const load = async patch => { const j = pd.designToJSON(); delete j.numbers.mark; Object.assign(j.numbers, patch); await pd.loadDesign(JSON.parse(JSON.stringify(j))); return pd.state.numMark; };
    out.dot = await boxes();
    const j = pd.designToJSON(); j.numbers.mark = 'underline'; await pd.loadDesign(JSON.parse(JSON.stringify(j))); out.ulState = pd.state.numMark; out.ulJSON = pd.designToJSON().numbers.mark; out.ul = await boxes();
    j.numbers.mark = 'none'; await pd.loadDesign(JSON.parse(JSON.stringify(j))); out.noneState = pd.state.numMark; out.none = await boxes();
    out.oldTrue = await load({ underline: true }); out.oldFalse = await load({ underline: false }); out.missing = await load({}); out.bad = await load({ mark: 'wavy' });
    return out; });
  expect(r.def).toBe('dot'); expect(r.json).toBe('dot'); expect(r.ulState).toBe('underline'); expect(r.ulJSON).toBe('underline'); expect(r.noneState).toBe('none');
  expect([r.oldTrue, r.oldFalse, r.missing, r.bad]).toEqual(['underline', 'none', 'dot', 'dot']);
  // keep boxes: underline grows them for the 6 and 9 faces; dot and none leave them at the plain ink box (the dot widens the text, so its box is wider than none's)
  expect(r.ul.keep.filter((v, i) => v > r.none.keep[i] + 1).length).toBeGreaterThanOrEqual(2);
  expect(r.dot.keep.filter((v, i) => Math.abs(v - r.none.keep[i]) > 1).length).toBeLessThanOrEqual(2);
  expect(r.dot.diag.some((v, i) => v > r.none.diag[i] + 0.5)).toBe(true);   // the dot widens the numeral box of 6 and 9
});
