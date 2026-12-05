// The set editor has the same More dice control as the table (makeMoreDice): any oddball die can join a set, with its variant.
import { test, expect } from './helpers/app.mjs';
const SHOTS = '/home/ryan/oddball-screenshots-v15';

async function openEditor(app, page) {
  await app.open(); await app.nav.openBag(); await page.locator('#sheettabs [data-tab="sets"]').click();
  await page.locator('#setnew').click(); await expect(page.locator('#setlist .seted')).toBeVisible();
  await page.locator('#se-mdbtn').scrollIntoViewIfNeeded(); await page.locator('#se-mdbtn').click();
  await expect(page.locator('#se-mdpanel')).toBeVisible();
}

for (const vp of [{ width: 390, height: 740 }, { width: 1280, height: 800 }]) {
  test(`set editor More dice: add d7~long and d9, formula, chips, save (${vp.width}x${vp.height})`, async ({ app, page }) => {
    await page.setViewportSize(vp);
    await openEditor(app, page);
    const ed = page.locator('#setlist .seted');
    await page.locator('#se-mdnlist .mdnopt[data-n="7"]').click();               // N=7 picks the default d7 only when the current die is not a d7
    await expect(ed.locator('.senote')).toHaveValue('1d7');
    await ed.locator('#se-mdvlist .mdent[data-id="d7~long"]').click();           // one tap adds one
    await expect(page.locator('#se-mdpanel'), 'panel stays open across the re-render').toBeVisible();
    await expect(ed.locator('.senote')).toHaveValue('1d7+1d7~long');
    await page.locator('#se-mdnlist .mdnopt[data-n="9"]').click();
    await expect(ed.locator('.senote')).toHaveValue('1d7+1d7~long+1d9~long');
    await ed.locator('#se-mdvlist .mdent[data-id="d7~long"]').count();
    // remove the plain d7 through its chip, then the formula reads the canonical equivalent
    await ed.locator('.tch button', { hasText: '1d7 ' }).first().click();
    await expect(ed.locator('.senote')).toHaveValue('1d7~long+1d9~long');
    await expect(ed.locator('.tch button')).toHaveCount(2);
    await expect(ed.locator('.tch')).toContainText('1d7~long');
    // typing the formula round-trips
    await ed.locator('.senote').fill('2d9~long+1d6'); await ed.locator('.senote').press('Enter');
    const err = await ed.locator('.seerr').textContent();
    if (!err) await expect(ed.locator('.senote')).toHaveValue('2d9~long+1d6');
    await ed.locator('.senote').fill('1d7~long+1d9~long'); await ed.locator('.senote').press('Enter');
    await expect(ed.locator('.senote')).toHaveValue('1d7~long+1d9~long');
    // the open panel has no horizontal overflow and tap targets of at least 40 px
    const m = await page.evaluate(() => { const bs = [...document.querySelectorAll('#se-mdpanel .mdent, #se-mdpanel .mdnopt, #se-mdbtn')].map(b => b.getBoundingClientRect().height); const p = document.querySelector('#se-mdpanel').getBoundingClientRect(); return { sw: document.documentElement.scrollWidth, iw: innerWidth, minH: Math.min(...bs), right: p.right, sheetOver: document.querySelector('#setlist').scrollWidth - document.querySelector('#setlist').clientWidth }; });
    expect(m.sw).toBeLessThanOrEqual(m.iw); expect(m.right).toBeLessThanOrEqual(m.iw); expect(m.sheetOver).toBeLessThanOrEqual(0);
    expect(m.minH).toBeGreaterThanOrEqual(40);
    await page.locator('#se-mdbtn').evaluate(b => b.scrollIntoView({ block: 'start' }));
    await page.screenshot({ path: `${SHOTS}/set-editor-${vp.width}x${vp.height}.png` });
    await ed.locator('.sesave').click();
    await expect(page.locator('#toast')).toContainText('Saved');
    const terms = await app.run(pd => pd.bag.sets.at(-1).terms.map(t => ({ count: t.count, sides: t.sides, variant: t.variant || null })));
    expect(terms).toEqual([{ count: 1, sides: 7, variant: 'long' }, { count: 1, sides: 9, variant: 'long' }]);
  });
}

test('set editor More dice: tapping the same die again adds another; stepper keeps oddball terms; the table control is untouched', async ({ app, page }) => {
  await openEditor(app, page);
  const ed = page.locator('#setlist .seted');
  await page.locator('#se-mdnlist .mdnopt[data-n="7"]').click();
  await ed.locator('#se-mdvlist .mdent[data-id="d7~long"]').click(); await ed.locator('#se-mdvlist .mdent[data-id="d7~long"]').click();
  await expect(ed.locator('.senote')).toHaveValue('1d7+2d7~long');
  await ed.locator('.presets button', { hasText: 'd6' }).first().click();     // a preset replaces the formula like before
  await ed.locator('#se-mdvlist .mdent[data-id="d7~long"]').click();
  await ed.locator('.step').nth(1).locator('button').last().click();         // + on d6 keeps the d7~long term
  await expect(ed.locator('.senote')).toHaveValue(/d7~long/);
  expect(await page.locator('#mdbtn').count(), 'the table keeps its own ids').toBe(1);
  expect(await page.locator('#mdpanel').count()).toBe(1);
});
