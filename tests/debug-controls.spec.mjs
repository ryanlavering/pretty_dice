// PD-244: debug controls (?debug): wall opacity, per-combo wall sliders, paint of tray + skirt, clipboard capture. Off by default and no physics change.
import { test, expect } from './helpers/app.mjs';

test('@quick no debug panel and no overlay without ?debug', async ({ app }) => {
  await app.open({ query: 'oddball&shape=custom&notation=1d6', seed: 3 });
  expect(await app.page.locator('#dbgpanel').count()).toBe(0);
  expect(await app.run(pd => pd.debugCtl.group)).toBeNull();
});

test('@quick debug panel: off by default, paint matches the physics bounds and follows a resize, sliders override per combo', async ({ app }) => {
  await app.open({ query: 'oddball&debug=1&shape=custom&notation=1d6', seed: 3 });
  const p = app.page;
  await expect(p.locator('#dbgpanel')).toBeVisible();
  expect(await p.locator('#dbgpaint').isChecked()).toBe(false);
  expect(await p.locator('#dbgop').inputValue()).toBe('0');
  const r0 = await app.run(pd => { const o = pd.simRoll({ rerolls: 0 }); return { w: o.rollWall, h: o.rollHalf, g: pd.debugCtl.group }; });
  expect(r0.g, 'nothing drawn by default').toBeNull();
  await p.locator('#dbgpaint').check();
  const a = await app.run(pd => { const g = pd.debugCtl.group, box = n => { const q = g.getObjectByName(n).geometry.parameters; return [q.width, q.height]; }; return { tray: box('dbgTray'), skirt: box('dbgSkirt') }; });
  expect(a.tray[0]).toBeCloseTo(2 * r0.h.x, 3); expect(a.tray[1]).toBeCloseTo(2 * r0.h.z, 3);
  expect(a.skirt[0]).toBeCloseTo(2 * (r0.h.x + r0.w.apron), 3); expect(a.skirt[1]).toBeCloseTo(2 * (r0.h.z + r0.w.apron), 3);
  // opacity adds wall meshes
  await p.locator('#dbgop').evaluate(e => { e.value = '0.5'; e.dispatchEvent(new Event('input')); });
  expect(await app.run(pd => pd.debugCtl.group.children.length)).toBeGreaterThan(2);
  // a bigger roll resizes the tray and the overlay follows
  await app.open({ query: 'oddball&debug=1&shape=custom&notation=9d6', seed: 3 });
  const r1 = await app.run(pd => { const o = pd.simRoll({ rerolls: 0 }); const m = pd.debugCtl.group.getObjectByName('dbgTray'); return { h: o.rollHalf, w: m.geometry.parameters.width }; });
  expect(r1.h.x).toBeGreaterThan(r0.h.x); expect(r1.w).toBeCloseTo(2 * r1.h.x, 3);
  // sliders: override for this combo only, applied to the next roll
  await p.locator('#dbgapron').evaluate(e => { e.value = '2.5'; e.dispatchEvent(new Event('input')); });
  expect(await app.run(pd => pd.simRoll({ rerolls: 0 }).rollWall.apron)).toBeCloseTo(2.5, 5);
  await app.open({ query: 'oddball&debug=1&shape=custom&notation=1d6', seed: 3 });
  expect(await app.run(pd => pd.simRoll({ rerolls: 0 }).rollWall.apron), 'another combo keeps the default').toBeCloseTo(r0.w.apron, 5);
});

test('@quick capture returns the layout and copies to the clipboard (or reports the failure)', async ({ app }) => {
  await app.open({ query: 'oddball&debug=1&shape=custom&notation=2d6', seed: 3 });
  const c = await app.run(pd => { pd.simRoll({ rerolls: 0 }); return pd.debugCtl.capture(); });
  expect(c.combo).toContain('2d6'); expect(c.dice.length).toBe(2); expect(c.wall.apron).toBeGreaterThan(0); expect(c.engine).toMatch(/^e\d+$/);
  await app.page.locator('#dbgcopy').click();
  await expect(app.page.locator('#dbgstat')).toHaveText(/Copied|Copy failed/);
});

test('@quick debug number sizes: three points per shape, Large at 70% of the slider, an edit is stored under .numk', async ({ app }) => {
  await app.open({ query: 'oddball&debug=1&shape=custom&notation=1d7~gum', seed: 3 });
  const p = app.page;
  await expect(p.locator('#dbgnk')).toBeVisible();
  const f = await app.run(pd => { const { NUMK } = pd.debugCtl.nk; const k = NUMK['d7~gum'];
    return { k: [...k], n: Object.keys(NUMK).length }; });
  expect(f.k.length).toBe(3); expect(f.n).toBeGreaterThan(50);
  await p.locator('#dbgnk').selectOption('d7~gum');
  await p.locator('#dbgnk1').evaluate(e => { e.value = '2.5'; e.dispatchEvent(new Event('input')); });
  expect(await app.run(pd => pd.debugCtl.nk.NUMK['d7~gum'][1])).toBe(2.5);
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('prettydice.debug.v1')).numk);
  expect(saved['d7~gum'][1]).toBe(2.5); expect(Object.keys(saved)).toEqual(['d7~gum']);
});

test('@quick debug number sizes: every shape of the bag sets is listed, and Pick die selects the clicked die', async ({ app }) => {
  await app.open({ query: 'oddball&debug=1&shape=custom&notation=1d7~gum+1d12~triakis', seed: 3 });
  const p = app.page;
  const opts = await p.locator('#dbgnk option').evaluateAll(o => o.map(x => x.value));
  for (const k of ['d20', 'd60', 'd24~hexakis', 'd12~triakis', 'd2~square', 'd4~dreidel', 'd60~pent', 'd9~gem', 'prism', 'map:d6', 'pips']) expect(opts, k).toContain(k);
  await app.run(async pd => { pd.state.shape = 'custom'; pd.state.notation = '1d7~gum+1d12~triakis'; await pd.buildDice(); });
  await p.waitForTimeout(500);
  const pts = await app.run(pd => [0, 1].map(i => pd.debugCtl.dieScreen(i)));
  await p.getByRole('button', { name: /Pick die/ }).click();
  for (const [i, key] of [[0, 'd7~gum'], [1, 'd12~triakis']]) {
    await p.mouse.click(pts[i].x, pts[i].y);
    expect(await p.locator('#dbgnk').inputValue(), `die ${i}`).toBe(key);
  }
});

test('@quick debug panel: collapses with the button, drags by its title, and keeps both across a reload', async ({ app }) => {
  await app.open({ query: 'oddball&debug=1&shape=custom&notation=1d6', seed: 3 });
  const p = app.page, box = async () => p.locator('#dbgpanel').boundingBox();
  const full = await box(); await expect(p.locator('#dbgop')).toBeVisible();
  await p.locator('#dbgtoggle').click();
  await expect(p.locator('#dbgop')).toBeHidden(); expect((await box()).height).toBeLessThan(full.height / 2);
  const start = await box(), h = await p.locator('#dbghead').boundingBox(), x0 = h.x + 20, y0 = h.y + h.height / 2;
  await p.mouse.move(x0, y0); await p.mouse.down(); await p.mouse.move(x0 + 200, y0 - 150, { steps: 4 }); await p.mouse.up();
  const moved = await box(); expect(Math.abs(moved.x - (start.x + 200))).toBeLessThan(3); expect(Math.abs(moved.y - (start.y - 150))).toBeLessThan(3);
  await p.reload(); await p.waitForFunction(() => window.__ready === true, null, { timeout: 90_000 });
  const again = await box(); expect(Math.abs(again.x - moved.x)).toBeLessThan(3); await expect(p.locator('#dbgop')).toBeHidden();
  await p.locator('#dbgtoggle').click(); await expect(p.locator('#dbgop')).toBeVisible();
});
