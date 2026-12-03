// Screenshots of the More dice control: node tools/oddball/controls-shot.mjs OUT_DIR   (desktop 1280 and phone 390; own test server on 8144)
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const out = process.argv[2], base = 'http://127.0.0.1:8144';
const server = spawn(process.execPath, [new URL('../../scripts/serve.mjs', import.meta.url).pathname, '8144'], { stdio: 'ignore' });
for (let i = 0; i < 50 && !(await fetch(base + '/index.html').then(r => r.ok, () => false)); i++) await new Promise(r => setTimeout(r, 100));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas'] });
try {
  for (const [name, vp, dsf] of [['desktop', { width: 1280, height: 900 }, 1], ['phone', { width: 390, height: 844 }, 2]]) {
    const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: dsf }), page = await ctx.newPage();
    page.on('pageerror', e => console.error('[pageerror]', e.message));
    await page.goto(`${base}/index.html?libs=local&multipoop&seed=1&lite`); await page.waitForFunction(() => window.__ready === true, null, { timeout: 120_000 });
    const shot = async n => page.screenshot({ path: `${out}/${name}-${n}.png` });
    await page.locator('#mdbtn').scrollIntoViewIfNeeded(); await shot('1-closed');
    await page.locator('#mdbtn').click(); await page.locator('.mdent[data-id="d3~d6"]').hover(); await page.locator('#mdbtn').scrollIntoViewIfNeeded(); await shot('2-open');
    await page.locator('#mdn').fill('7'); await page.locator('.mdent[data-id="d7~long"]').hover(); await page.locator('#mdn').scrollIntoViewIfNeeded(); await shot('3-N7-variants');
    await page.locator('#mdvar').selectOption('d7~long'); await page.locator('#mdn').scrollIntoViewIfNeeded(); await shot('4-picked');
    await page.locator('.mdent[data-id="d120"]').scrollIntoViewIfNeeded(); await page.locator('.mdent[data-id="d120"]').hover(); await shot('5-d120');
    await ctx.close();
  }
} finally { await browser.close(); server.kill(); }
