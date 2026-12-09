// Size caps and weight of straddling / edge numerals (docs/design/oddball-dice-design.md, "Round paint").
import { test, expect } from './helpers/app.mjs';

test('@quick straddling numerals: capped to .8 face inradii, slider minimum prints clearly small, stroke matches the standard weight', async ({ app }) => {
  test.setTimeout(280_000);
  await app.open({ query: 'oddball' });
  const r = await app.run(async pd => {
    const S = await import('/src/straddle.js'), O = await import('/src/oddball.js'), out = {};
    for (const id of ['d11~gem', 'd7~barrel']) for (const size of [0.45, 0.65]) {
      pd.state.radius = 0.04; pd.state.numSize = size; pd.state.numMark = 'none'; pd.state.shape = 'custom'; pd.state.notation = id; await pd.buildDice();
      const d = pd.dice[0], D = d.atlas.decals || [], rs = d.faces.map(f => O.faceFrame(f).r).sort((a, b) => a - b), med = rs[rs.length >> 1];
      out[id + '@' + size] = { n: D.length, maxCap: Math.max(0, ...D.map(x => x.h)) / med, stroke: Math.max(0, ...D.map(x => x.ink.stroke)), scale: S.decalScale(size) };
    }
    out.scales = [S.decalScale(0.45), S.decalScale(0.65), S.decalScale(1.9)];
    return out;
  });
  for (const id of ['d11~gem', 'd7~barrel']) {
    const a = r[id + '@0.65'], m = r[id + '@0.45'];
    expect(a.n, id).toBeGreaterThan(0); if (id === 'd11~gem') expect(a.maxCap, 'cap <= .8 inradii').toBeLessThanOrEqual(0.8 + 1e-6); expect(a.stroke, `${id} no extra stroke`).toBe(0);
    expect(m.scale, `${id} minimum is a third of default`).toBeLessThan(0.4);
  }
  expect(r.scales[1]).toBe(1); expect(r.scales[2], 'the slider top (1.9) stays under the DECAL_BIG_MAX cap').toBeLessThanOrEqual(3.5);
});
