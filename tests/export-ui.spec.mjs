// Solid export panel (Save & export > "Export STL (3D print)"): reachable and fitting on a phone and a desktop, builds a file and hands it over
// (a download link normally; the claude.ai artifact `downloads` capability, as a zip, when the viewer offers it).
import { test, expect } from './helpers/app.mjs';

for (const vp of [{ width: 390, height: 740 }, { width: 1280, height: 800 }]) {
  test.describe(`${vp.width}x${vp.height}`, () => {
    test.use({ viewport: vp });

    test('button reachable, panel fits the screen, Export downloads an STL', async ({ app, page }) => {
      await app.open({ query: 'shape=d6' });
      const btn = page.locator('#exp3d'); await btn.scrollIntoViewIfNeeded(); await expect(btn).toBeVisible(); await expect(btn).toContainText('Export STL');
      await btn.click(); const panel = page.locator('#exp3dpanel'); await expect(panel).toBeVisible();
      for (const sel of ['#exp3dsize', '#exp3dorient', '#exp3ddepth', '#exp3dgo']) { await page.locator(sel).scrollIntoViewIfNeeded(); const b = await page.locator(sel).boundingBox(); expect(b.x, sel).toBeGreaterThanOrEqual(0); expect(b.x + b.width, sel).toBeLessThanOrEqual(vp.width + 1); }
      const pb = await panel.boundingBox(); expect(pb.x + pb.width).toBeLessThanOrEqual(vp.width + 1);
      await expect(page.locator('#exp3dtipflat')).toBeHidden();                       // only for tip-down
      await page.selectOption('#exp3dorient', 'tip'); await expect(page.locator('#exp3dtipflat')).toBeVisible(); await page.selectOption('#exp3dorient', 'flat');
      await page.fill('#exp3dsize', '18'); await page.locator('#exp3dsize').dispatchEvent('change');
      expect(await app.run(pd => pd.state.sizeMm)).toBe(18);
      const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), page.click('#exp3dgo')]);
      expect(dl.suggestedFilename()).toMatch(/^pretty-dice-d6-18mm\.stl$/);
      await expect(page.locator('#exp3dstatus')).toContainText('triangles'); await expect(page.locator('#exp3dstatus')).toContainText('flat face down');
      expect(await app.run(() => window.__lastExport.via)).toBe('download-link');
    });

    test('3MF controls: format switch, hints default on, numerals body off, no horizontal scroll, buttons >= 40 px', async ({ app, page }) => {
      await app.open({ query: 'shape=set7' });
      const btn = page.locator('#exp3d'); await btn.scrollIntoViewIfNeeded(); await btn.click(); await page.selectOption('#exp3dfmt', '3mf');
      await expect(page.locator('#exp3dhints')).toBeChecked(); await expect(page.locator('#exp3dnum')).not.toBeChecked(); await expect(page.locator('#exp3dset')).not.toBeChecked();
      for (const sel of ['#exp3dfmt', '#exp3dset', '#exp3dhints', '#exp3dnum', '#exp3dgo']) { await page.locator(sel).scrollIntoViewIfNeeded(); const b = await page.locator(sel).boundingBox(); expect(b.x + b.width, sel).toBeLessThanOrEqual(vp.width + 1); }
      expect((await page.locator('#exp3dgo').boundingBox()).height).toBeGreaterThanOrEqual(40); expect((await btn.boundingBox()).height).toBeGreaterThanOrEqual(40);
      await expect(page.locator('#exp3dnotes')).toContainText('seams random'); await expect(page.locator('#exp3dgo')).toHaveText('Export 3MF');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
      await page.selectOption('#exp3dfmt', 'stl'); await expect(page.locator('#exp3dhints')).toBeHidden();
    });

    test('artifact viewer (allow-list has zip, not stl): the downloads capability gets a zip holding the STL', async ({ app, page }) => {
      await page.addInitScript(() => { window.claude = { use: async n => n === 'downloads' ? { save: async r => { if (/\.(stl|3mf)$/.test(r.filename)) throw { code: 'rejected_extension', message: 'not allowed' }; window.__saved = { filename: r.filename, size: r.data.size }; return { status: 'saved' }; } } : null }; });
      await app.open({ query: 'shape=d6' });
      const btn = page.locator('#exp3d'); await btn.scrollIntoViewIfNeeded(); await btn.click(); await page.locator('#exp3dgo').scrollIntoViewIfNeeded(); await page.click('#exp3dgo');
      await page.waitForFunction(() => window.__saved, null, { timeout: 60_000 });
      const sv = await page.evaluate(() => window.__saved); expect(sv.filename).toMatch(/^pretty-dice-d6-16mm\.zip$/); expect(sv.size).toBeGreaterThan(5000);
      await expect(page.locator('#exp3dstatus')).toContainText('unzip');
    });
    test('artifact viewer that accepts stl: the bare STL is saved, no zip', async ({ app, page }) => {
      await page.addInitScript(() => { window.claude = { use: async n => n === 'downloads' ? { save: async r => { window.__saved = { filename: r.filename, size: r.data.size }; return { status: 'saved' }; } } : null }; });
      await app.open({ query: 'shape=d6' });
      const btn = page.locator('#exp3d'); await btn.scrollIntoViewIfNeeded(); await btn.click(); await page.locator('#exp3dgo').scrollIntoViewIfNeeded(); await page.click('#exp3dgo');
      await page.waitForFunction(() => window.__saved, null, { timeout: 60_000 });
      const sv = await page.evaluate(() => window.__saved); expect(sv.filename).toMatch(/^pretty-dice-d6-16mm\.stl$/); expect(sv.size).toBeGreaterThan(5000);
      await expect(page.locator('#exp3dstatus')).not.toContainText('unzip');
    });
  });
}

// PD-236: an open export panel follows the dice on the table (die list, size placeholder) without being hidden and shown again.
test('export panel follows a dice change while open', async ({ app, page }) => {
  await app.open({ query: 'shape=d6' });
  await page.locator('#exp3d').scrollIntoViewIfNeeded(); await page.locator('#exp3d').click();
  await expect(page.locator('#exp3ddie option').first()).toContainText('d6');
  const ph0 = await page.locator('#exp3dsize').getAttribute('placeholder');
  await app.run(async pd => { pd.state.shape = 'd20'; pd.state.notation = 'd20'; await pd.buildDice(); });
  await expect(page.locator('#exp3ddie option').first()).toContainText('d20');
  expect(await page.locator('#exp3dsize').getAttribute('placeholder')).not.toBe(ph0);
});
