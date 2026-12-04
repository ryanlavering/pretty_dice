// The numeral underline setting (6, 9 and other numbers that read as another number turned upside down): default on everywhere, saved in the design JSON, old designs load as on, off draws none.
import { test, expect } from './helpers/app.mjs';

test('@quick underline setting: default on, saved in the design JSON, an old design without it loads on, off draws no underline and persists', async ({ app }) => {
  test.setTimeout(180_000);
  await app.open({ query: 'oddball' });
  const r = await app.run(async pd => {
    const out = {}; out.def = pd.state.numUnderline; out.json = pd.designToJSON().numbers.underline;
    const ink = async () => { await pd.buildDice(); const d = pd.dice[0], at = d.atlas; return at.info.map(i => (i.keep || []).reduce((s, k) => s + (k.b - k.t), 0)); };
    pd.state.shape = 'd10'; pd.state.notation = 'd10'; out.onBoxes = await ink();
    const j = pd.designToJSON(); j.numbers.underline = false; await pd.loadDesign(JSON.parse(JSON.stringify(j))); out.offState = pd.state.numUnderline; out.offJSON = pd.designToJSON().numbers.underline; out.offBoxes = await ink();
    const old = pd.designToJSON(); delete old.numbers.underline; await pd.loadDesign(JSON.parse(JSON.stringify(old))); out.oldState = pd.state.numUnderline;
    return out; });
  expect(r.def).toBe(true); expect(r.json).toBe(true);
  expect(r.offState).toBe(false); expect(r.offJSON).toBe(false); expect(r.oldState).toBe(true);
  // d10: labels 0..9 (or 1..10); the faces printing 6 and 9 get taller keep-out boxes with the underline on
  const taller = r.onBoxes.filter((v, i) => v > r.offBoxes[i] + 1).length; expect(taller).toBeGreaterThanOrEqual(2);
  expect(r.onBoxes.filter((v, i) => v < r.offBoxes[i] - 1).length).toBe(0);
});
