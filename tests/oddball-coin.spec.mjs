// d2 coin flick spin (owner request, 2026-12-02): a flicked or dragged coin gets extra end-over-end spin; fairness holds; no other die gets it.
import { test, expect } from './helpers/app.mjs';

// a spread of gestures: quick flicks and slow drags in every screen direction (dx, dy px over ms)
const GEST = [[220, 0, 120], [-220, 0, 120], [0, -240, 110], [0, 200, 140], [160, -160, 150], [-150, -150, 160], [120, 0, 300], [0, -90, 330], [260, -60, 90], [-200, 80, 200]];

test('@quick coin flick spin: function bounds, inward bias, other dice are not touched', async ({ app }) => {
  await app.open({ query: 'oddball' });
  const r = await app.run(pd => {
    const C = pd.COIN_FLIP, out = { C, fwd: 0, n: 400, maxK: 0, minK: 1e9, nullAtRest: pd.coinFlipSpin(0, 0, 10, .1, .1), isCoin: ['d2', 'd2~square', 'd2~d6', 'd3', 'd20', 'd120'].map(n => [n, pd.isCoin({ name: n })]) };
    for (let i = 0; i < out.n; i++) { const sp = 7 + 23 * (i / out.n), a = pd.coinFlipSpin(10, 0, sp, ((i * 0.618) % 1), ((i * 0.381) % 1)); const k = Math.hypot(a.x, a.y, a.z);
      if (a.z < 0) out.fwd++; out.maxK = Math.max(out.maxK, k); out.minK = Math.min(out.minK, k); if (a.y !== 0 || Math.abs(a.x) > 1e-9) out.bad = true; }   // throw along +x: the axis is z, never vertical
    return out; });
  expect(r.nullAtRest).toBeNull();
  expect(r.bad, 'axis horizontal and perpendicular to the throw').toBeFalsy();
  expect(r.fwd / r.n, 'about inwardBias of the flips run forward').toBeGreaterThan(r.C.inwardBias - .06);
  expect(r.fwd / r.n).toBeLessThan(r.C.inwardBias + .06);
  expect(r.maxK, 'bounded above').toBeLessThanOrEqual(r.C.spin * r.C.speedHi * (1 + r.C.jitter) + 1e-6);
  expect(r.minK, 'bounded below').toBeGreaterThanOrEqual(r.C.spin * r.C.speedLo * (1 - r.C.jitter) - 1e-6);
  expect(Object.fromEntries(r.isCoin)).toEqual({ d2: true, 'd2~square': true, 'd2~d6': false, d3: false, d20: false, d120: false });
});

// mean spin about the flip axis for a flick to the right (screen +x): the coin has a positive forward bias, other dice none
for (const [id, coin] of [['d2', true], ['d2~square', true], ['d2~d6', false], ['d6', false], ['d20', false]]) {
  test(`@quick flick through startRoll: ${id} ${coin ? 'gets' : 'does not get'} the extra flip spin`, async ({ app }) => {
    await app.open({ query: `oddball&shape=${encodeURIComponent(id)}`, seed: 5 });
    const m = await app.run(pd => { let s = 0, n = 0; for (let k = 0; k < 40; k++) { pd.simRoll(); pd.reseed(100 + k); pd.startRoll(true, false, pd.flickVel(220, 0, 120)); const b = pd.bodies[0], v = pd.flickVel(220, 0, 120); const l = Math.hypot(v.x, v.z); s += (b.angularVelocity.x * v.z - b.angularVelocity.z * v.x) / l * 1; n++; } return s / n; });
    if (coin) expect(m, `${id} mean forward spin`).toBeGreaterThan(8); else expect(Math.abs(m), `${id} mean spin about the flip axis ~0`).toBeLessThan(8);
  });
}

// fairness: seeded flicked and dragged coin throws, first settle and re-rolls as in the app
for (const id of ['d2', 'd2~square']) {
  test(`oddball coin ${id}: 300 flicked/dragged throws are fair (chi2 < 10.8) and the void rate stays low`, async ({ app }) => {
    test.setTimeout(240_000);
    await app.open({ query: `oddball&shape=${encodeURIComponent(id)}`, seed: 21 });
    const r = await app.run((pd, g) => { const c = [0, 0, 0]; let first = 0, left = 0, unsettled = 0; const N = 300;
      for (let k = 0; k < N; k++) { const [dx, dy, ms] = g[k % g.length]; const o = pd.simRoll({ rerolls: 6, flick: { dx, dy, ms } }); first += o.firstLeans; left += o.leans; if (!o.settled) unsettled++; const l = o.dice[0] && o.dice[0].label; if (l === 1 || l === 2) c[l]++; }
      return { c, first, left, unsettled, N }; }, GEST);
    const n = r.c[1] + r.c[2], e = n / 2, chi = (r.c[1] - e) ** 2 / e + (r.c[2] - e) ** 2 / e;
    console.log(`${id}: 1=${r.c[1]} 2=${r.c[2]} chi2=${chi.toFixed(2)} first-settle void ${r.first}/${r.N} left ${r.left} unsettled ${r.unsettled}`);
    expect(n, 'every throw ends on a face').toBe(r.N);
    expect(chi, 'chi-square 1 df, 0.999 limit').toBeLessThan(10.83);
    expect(r.first / r.N, 'void/rim rate of the first settle').toBeLessThan(.1);
    expect(r.left).toBe(0); expect(r.unsettled).toBe(0);
  });
}
