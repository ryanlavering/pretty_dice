// PD-248: the menu has a Report a bug link to the GitHub issue form, with the context prefilled (and no private data).
import fs from 'node:fs';
import { test, expect } from './helpers/app.mjs';
test('@quick Report a bug is a new-tab link to the issue form with version and device context', async ({ app }) => {
  await app.open();
  const { page } = app;
  await page.locator('#drawerbtn').click(); await page.locator('#bugbtn').click();
  await expect(page.locator('#bugsheet')).toBeVisible();
  const a = page.locator('#bugopen');
  await expect(a).toHaveAttribute('target', '_blank');
  const u = new URL(await a.getAttribute('href'));
  expect(u.origin + u.pathname).toBe('https://github.com/ryanlavering/pretty_dice/issues/new');
  expect(u.searchParams.get('template')).toBe('bug.yml');
  const ctx = u.searchParams.get('context');
  expect(ctx).toMatch(/Version: 4\.6 \(engine e\d+\)/);
  expect(ctx).toMatch(/Device: (desktop|mobile)/);
  expect(ctx).toMatch(/Room: (Design|Play)/);
  expect(ctx).toMatch(/Screen: \d+x\d+/);
  expect(ctx).toContain('Debug info: not included');
  expect(ctx).not.toMatch(/@/);
  const yml = fs.readFileSync(new URL('../.github/ISSUE_TEMPLATE/bug.yml', import.meta.url), 'utf8');
  for (const id of ['did', 'saw', 'expected', 'context', 'debug']) expect(yml).toContain(`id: ${id}`);
  expect(yml).toContain('labels: ["bug"]');
});
test('@quick Copy debug info puts a readable copy on the clipboard and says so in the form', async ({ app }) => {
  await app.open(); const { page } = app;
  await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async t => { window.__clip = t; } } }); });
  await page.locator('#drawerbtn').click(); await page.locator('#bugbtn').click(); await page.locator('#bugcopy').click();
  await expect(page.locator('#bugstat')).toContainText('Copied');
  const b = await app.run(async pd => { const b = await pd.decodeDebugInfo(window.__clip); return { fmt: b.fmt, app: b.build.app, designs: b.snapshot.bag.designs.length }; });
  expect(b.fmt).toBe('pd-replay/1'); expect(b.designs).toBeGreaterThan(0);
  expect(new URL(await page.locator('#bugopen').getAttribute('href')).searchParams.get('context')).toContain('Debug info: copied');
  await page.keyboard.press('Escape'); await expect(page.locator('#bugsheet')).toBeHidden();
});
test('@quick the menu links to the table game in a new tab', async ({ app }) => {
  await app.open(); const a = app.page.locator('#tablegame');
  await expect(a).toHaveAttribute('href', /^https:\/\/ryanlavering\.github\.io\/mostly_doomed\/$/); await expect(a).toHaveAttribute('target', '_blank');
});
for (const [w, h] of [[390, 740], [360, 600]]) test(`every menu item can be reached on a ${w}x${h} phone, with What's new showing`, async ({ browser, baseURL }) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, baseURL }), page = await ctx.newPage();
  try {
    await page.addInitScript(() => localStorage.setItem('prettydice.whatsnew', '4.5'));
    await page.goto('/index.html?libs=local&seed=3&lite'); await page.waitForFunction(() => window.__ready && window.__pd, null, { timeout: 60_000 });
    const open = () => page.evaluate(() => document.getElementById('drawer').classList.contains('open'));
    if (!await open()) await page.locator('#drawerbtn').click();
    await expect(page.locator('#newbtn')).toBeVisible();
    const bad = await page.evaluate(async () => { await new Promise(r => setTimeout(r, 400)); const out = [], lag = document.getElementById('lagtoast'); if (lag) lag.style.display = 'none';   /* software rendering only */ for (const e of document.querySelectorAll('#dmenu .di')) { if (!e.offsetParent) continue; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(), x = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || !e.contains(x)) out.push([e.id, Math.round(r.top), x && x.id]); } return out; });
    if (process.env.MENU_SHOT) await page.screenshot({ path: `${process.env.MENU_SHOT}/menu-${w}.png` });
    expect(bad).toEqual([]);
  } finally { await ctx.close(); }
});
