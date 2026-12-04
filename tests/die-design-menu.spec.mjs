// PD-142.38 slice 8: long-press (or right-click) a die in the Play room to change that one die's design.
import { test, expect } from './helpers/app.mjs';

test.beforeEach(async ({ shared }) => { await shared.reset(11); await shared.run(pd => pd.endGame()); });

const setup = async app => {
  await app.run(async pd => { await pd.bagOps.addBlank(); pd.state.shape = 'custom'; pd.state.notation = '3d6'; pd.buildDice(); pd.startRoll(false, false); });
  await app.run(pd => { pd.pause(); pd.simRoll(); pd.renderOnce(); });
};
// a die that lies in the apron can sit off screen or under the side panel with the camera paused (the live view eases out): pick one the pointer can actually reach
const reach = (app, not = -1) => app.run((pd, not) => { const dock = document.querySelector('#qbar').getBoundingClientRect().top; for (let i = 0; i < pd.dice.length; i++) { if (i === not) continue; const p = pd.dieScreen(i), e = document.elementFromPoint(p.x, p.y); if (p.x > 20 && p.x < innerWidth - 20 && p.y > 20 && p.y < dock - 2 && e && e.tagName === 'CANVAS') return i; } return -1; }, not);
const faces = app => app.run(pd => pd.faces.join(','));
const designs = app => app.run(pd => pd.dice.map(d => d.design || null));

test('long-press opens the design menu without holding the die; picking re-skins only that die, keeps faces and the total', async ({ shared: app }) => {
  await setup(app); const page = app.page;
  const f0 = await faces(app), tot0 = await app.run(pd => document.getElementById('result').textContent);
  const k = await reach(app), pt = await app.run((pd, k) => pd.dieScreen(k), k);
  await page.mouse.move(pt.x, pt.y); await page.mouse.down(); await page.waitForTimeout(650);
  await expect(page.locator('#cardmenu')).toBeVisible(); await page.mouse.up();
  expect(await app.run(pd => pd.held), 'long-press does not hold').toEqual([]);
  const other = await app.run(pd => pd.bag.designs.find(d => d.id !== pd.bag.active.design).id);
  await page.locator('#cardmenu button', { hasText: await app.run(pd => pd.bag.designs.find(d => d.id !== pd.bag.active.design).name) }).click();
  await page.waitForTimeout(300);
  expect(await app.run(pd => pd.dice.length)).toBe(3);
  const ds = await designs(app); expect(ds[k]).toBe(other); expect(ds.filter((d, i) => i !== k).every(d => !d)).toBe(true);
  expect(await faces(app)).toBe(f0);
  expect(await app.run(pd => document.getElementById('result').textContent)).toBe(tot0);
});

test('a short tap still holds a die and opens no menu', async ({ shared: app }) => {
  await setup(app); const page = app.page, pt = await app.run((pd, k) => pd.dieScreen(k), await reach(app));
  await page.mouse.click(pt.x, pt.y); await page.waitForTimeout(700);
  await expect(page.locator('#cardmenu')).toBeHidden(); expect(await app.run(pd => pd.held)).toHaveLength(1);
});

test('no menu outside the Play room', async ({ shared: app }) => {
  await setup(app);
  expect(await app.run(pd => pd.dieMenu(0))).toBe(true);
  await app.page.keyboard.press('Escape'); await app.page.mouse.click(5, 5);
  await app.nav.toDesign();
  expect(await app.run(pd => pd.dieMenu(0)), 'not in the Play room').toBe(false);
});

// PD-142.38.50 / .53: the owner's case with the dock box in play (the specs above set the state directly and leave the box alone).
const rollFromBox = async (app, text) => {
  await app.open(); await app.run(async pd => { await pd.bagOps.addBlank(); });
  await app.nav.toPlay();
  await app.page.fill('#rollbox', text); await app.page.click('#rollbtn');
  await app.run(pd => { pd.pause(); pd.simRoll(); pd.renderOnce(); });
};
const longPress = async (app, i) => { const pt = await app.run((pd, i) => pd.dieScreen(i), i); await app.page.mouse.move(pt.x, pt.y); await app.page.mouse.down(); await app.page.waitForTimeout(650); await expect(app.page.locator('#cardmenu')).toBeVisible(); await app.page.mouse.up(); };

test('with a formula in the dock box, picking a design for one die re-skins only that die and the box follows (.38.50)', async ({ app, page }) => {
  await rollFromBox(app, '3d6');
  const k = await reach(app); await longPress(app, k);
  const name = await app.run(pd => pd.bag.designs.find(d => d.id !== pd.bag.active.design).name);
  await page.locator('#cardmenu button', { hasText: name }).click(); await page.waitForTimeout(300);
  const ds = await app.run(pd => pd.dice.map(d => d.design || null));
  expect(ds[k], 'the long-pressed die carries the other design').toBeTruthy(); expect(ds.filter((d, i) => i !== k).every(d => !d)).toBe(true);
  expect(await app.run(pd => pd.state.notation), 'the room hop did not put the old box text back').toContain('@');
  expect(await page.locator('#rollbox').inputValue(), 'the box shows the new formula').toBe(await app.run(pd => pd.state.notation));
});
test('Adv: the menu says the layout cannot mix designs and the formula in the box is untouched (.38.50)', async ({ app, page }) => {
  await rollFromBox(app, '2d20kh1');
  await longPress(app, 0);
  await expect(page.locator('#cardmenu')).toContainText('cannot mix');
  await page.keyboard.press('Escape');
  expect(await page.locator('#rollbox').inputValue()).toBe('2d20kh1'); expect(await app.run(pd => pd.state.notation)).toBe('2d20kh1');
});
test('a box edit typed since the last room hop still wins on the next Design hop (.38.53)', async ({ app, page }) => {
  await rollFromBox(app, '3d6');
  await page.fill('#rollbox', '5d8');   // typed, not sent
  await app.nav.toDesign();
  expect(await app.run(pd => pd.state.notation)).toBe('5d8');
});
