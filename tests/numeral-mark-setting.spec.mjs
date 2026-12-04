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
    pd.state.numMark = 'dot'; out.dot = await boxes();
    const j = pd.designToJSON(); j.numbers.mark = 'underline'; await pd.loadDesign(JSON.parse(JSON.stringify(j))); out.ulState = pd.state.numMark; out.ulJSON = pd.designToJSON().numbers.mark; out.ul = await boxes();
    j.numbers.mark = 'none'; await pd.loadDesign(JSON.parse(JSON.stringify(j))); out.noneState = pd.state.numMark; out.none = await boxes();
    out.oldTrue = await load({ underline: true }); out.oldFalse = await load({ underline: false }); out.missing = await load({}); out.bad = await load({ mark: 'wavy' });
    return out; });
  expect(r.def).toBe('underline'); expect(r.json).toBe('underline'); expect(r.ulState).toBe('underline'); expect(r.ulJSON).toBe('underline'); expect(r.noneState).toBe('none');
  expect([r.oldTrue, r.oldFalse, r.missing, r.bad]).toEqual(['underline', 'none', 'underline', 'underline']);
  // keep boxes: underline grows them for the 6 and 9 faces; dot and none leave them at the plain ink box (the dot widens the text, so its box is wider than none's)
  expect(r.ul.keep.filter((v, i) => v > r.none.keep[i] + 1).length).toBeGreaterThanOrEqual(2);
  expect(r.dot.keep.filter((v, i) => Math.abs(v - r.none.keep[i]) > 1).length).toBeLessThanOrEqual(2);
  expect(r.dot.diag.some((v, i) => v > r.none.diag[i] + 0.5)).toBe(true);   // the dot widens the numeral box of 6 and 9
});

test('@quick 6/9 mark: dotSupported rule; a chosen dot is drawn as the underline on edge layouts (barrel, gem, long) and as "6." on a standard die; none draws nothing', async ({ app }) => {
  test.setTimeout(120_000);
  await app.open({ query: 'oddball' });
  const r = await app.run(async pd => {
    const F = await import('/src/faceink.js'), out = { rule: [F.dotSupported('edges'), F.dotSupported(undefined), F.effectiveMark('dot', 'edges'), F.effectiveMark('dot', undefined), F.effectiveMark('none', 'edges'), F.effectiveMark('underline', undefined)] };
    out.def = pd.state.numMark;
    const ink = async (id, mark) => { pd.state.numMark = mark; pd.state.shape = id; pd.state.notation = id; await pd.buildDice(); const c = pd.dice[0].atlas.mask.image, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) k += d[i] + d[i + 1] + d[i + 2]; return k; };
    for (const id of ['d20', 'd9', 'd11~gem']) { out[id] = { none: await ink(id, 'none'), ul: await ink(id, 'underline'), dot: await ink(id, 'dot') }; }
    return out; });
  expect(r.rule).toEqual([false, true, 'underline', 'dot', 'none', 'underline']); expect(r.def).toBe('underline');
  expect(r.d20.dot, 'd20: dot draws "6." (not the underline)').not.toBe(r.d20.ul); expect(r.d20.dot).not.toBe(r.d20.none); expect(r.d20.ul).not.toBe(r.d20.none);
  for (const id of ['d9', 'd11~gem']) { expect(r[id].dot, `${id}: dot is drawn as the underline`).toBe(r[id].ul); expect(r[id].none, `${id}: none draws less`).toBeLessThan(r[id].ul); }
});

test('@quick 6/9 mark: in dot mode a two-digit ambiguous label (18/81) gets the underline, not a dot; a single 6 still gets the dot', async ({ app }) => {
  await app.open({ query: 'oddball' });
  const r = await app.run(async pd => {
    const A = await import('/src/atlas.js'), F = await import('/src/faceink.js');
    const ink = (labs, mark) => { const a = A.makeAtlas(labs.length, labs, 'cinzel', 0, false, { mark }), c = a.mask.image, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) k += d[i]; return k; };
    return { amb: [...F.ambiguousLabels([18, 81, 2, 3, 6, 9], false)].sort(), two: { none: ink([18, 81, 2, 3], 'none'), ul: ink([18, 81, 2, 3], 'underline'), dot: ink([18, 81, 2, 3], 'dot') }, one: { ul: ink([6, 9, 2, 3], 'underline'), dot: ink([6, 9, 2, 3], 'dot') } }; });
  expect(r.amb).toEqual(['18', '6', '81', '9']);
  expect(r.two.dot, 'dot mode draws 18/81 underlined').toBe(r.two.ul); expect(r.two.ul).toBeGreaterThan(r.two.none);
  expect(r.one.dot, 'a single 6/9 still gets the dot').not.toBe(r.one.ul);
});
