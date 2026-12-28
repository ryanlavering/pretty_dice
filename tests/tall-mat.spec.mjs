// PD-243: on a phone held upright in full view the tray stands upright and fills the height; elsewhere it is the tray it always was.
import { test, expect } from './helpers/app.mjs';
import { navFor } from './helpers/nav.mjs';
test('the tray is tall on an upright phone, in view, and unchanged beside the pane', async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true, baseURL }), page = await ctx.newPage();
  try {
    await page.goto('/index.html?libs=local&seed=3&lite'); await page.waitForFunction(() => window.__ready && window.__pd, null, { timeout: 60_000 });
    const nav = navFor(page); await nav.toPlay();
    const look = n => page.evaluate(n => { const pd = window.__pd; pd.pause(); pd.state.notation = n; pd.state.shape = 'custom'; pd.buildDice(); pd.simRoll(); pd.renderOnce(); pd.renderOnce();
      const V = pd.dice[0].mesh.position.constructor, h = { ...pd.rollHalf }, st = document.getElementById('stage').getBoundingClientRect(), dock = 1 - 2 * (document.getElementById('qbar').getBoundingClientRect().top - st.top) / st.height;
      const c = [[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => { const v = new V(a * h.x, -1.2, b * h.z).project(pd.camera); return [v.x, v.y]; }); pd.resume(); return { h, c, dock }; }, n);
    const side = await look('1d20'); expect(side.h).toEqual({ x: 2.4, z: 3.6 });
    await nav.fullView(true); await page.waitForFunction(() => document.getElementById('stage').clientHeight > 600);
    const one = await look('1d20'), many = await look('20d6');
    expect(one.h).toEqual({ x: 5.4, z: 3.6 }); expect(many.h.x).toBeCloseTo(1.5 * many.h.z, 5);
    for (const r of [one, many]) for (const [x, y] of r.c) { expect(Math.abs(x)).toBeLessThan(1); expect(y).toBeLessThan(.6); expect(y, 'above the dock').toBeGreaterThan(r.dock); }
  } finally { await ctx.close(); }
});
