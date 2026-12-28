// PD-290, PD-308: clearing the roll log or the tracker, and removing a row, can be undone; what came in since then stays.
import { test, expect } from './helpers/app.mjs';
const boot = async app => { await app.open(); await app.nav.toPlay(); await app.run(pd => { const quickOf = st => { pd.bag.sets.push({ id: 'tmp-quick', ...st }); const r = pd.setOps.quick('tmp-quick'); pd.bag.sets.pop(); return r; }; for (const n of [3, 4, 5]) quickOf({ name: 'S' + n, terms: [{ count: 1, sides: 6 }], mod: n }); }); await app.page.locator('#paneltabs [data-pane="log"]').click(); };
const clearIn = (app, box) => app.page.locator(`#logpanel ${box} button`, { hasText: /^Clear$/ });
const log = app => app.run(pd => pd.bag.log.map(e => e.set));
test('@quick Clear on the roll log offers Undo, and a roll made since stays', async ({ app }) => {
  await boot(app);
  await clearIn(app, '.lh').click();
  expect(await log(app)).toEqual([]);
  await app.run(pd => { const quickOf = st => { pd.bag.sets.push({ id: 'tmp-quick', ...st }); const r = pd.setOps.quick('tmp-quick'); pd.bag.sets.pop(); return r; }; quickOf({ name: 'Later', terms: [{ count: 1, sides: 6 }], mod: 0 }); });
  await app.page.locator('#undobtn').click();
  expect(await log(app)).toEqual(['S3', 'S4', 'S5', 'Later']);
  await expect(app.page.locator('#undobar')).toBeHidden();
});
test('@quick the tracker: Clear and Remove can be undone, whose turn it is stays right', async ({ app }) => {
  await boot(app);
  await app.run(pd => { pd.bag.init = { rows: [{ name: 'Ann', total: 18 }, { name: 'Orc', total: 12 }, { name: 'Bo', total: 7 }], turn: 1, round: 3 }; });
  await app.page.locator('#paneltabs [data-pane="table"]').click(); await app.page.locator('#paneltabs [data-pane="log"]').click();
  const init = () => app.run(pd => ({ rows: pd.bag.init.rows.map(r => r.name), turn: pd.bag.init.turn, round: pd.bag.init.round }));
  await clearIn(app, '.lih').click(); expect((await init()).rows).toEqual([]);
  await app.page.locator('#undobtn').click(); expect(await init()).toEqual({ rows: ['Ann', 'Orc', 'Bo'], turn: 1, round: 3 });
  await app.page.locator('#logpanel .lir').nth(1).getByLabel('Remove from initiative').click(); expect((await init()).rows).toEqual(['Ann', 'Bo']);
  await expect(app.page.locator('#undobar')).toContainText('Orc removed.');
  await app.page.locator('#undobtn').click(); expect(await init()).toEqual({ rows: ['Ann', 'Orc', 'Bo'], turn: 1, round: 3 });
});
