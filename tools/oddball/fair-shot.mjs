// Screenshots of the More dice panel with the fairness slider (Pass 5b): node tools/oddball/fair-shot.mjs OUT_DIR   (desktop 1280, own server on 8145)
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const out = process.argv[2], base = 'http://127.0.0.1:8145';
const server = spawn(process.execPath, [new URL('../../scripts/serve.mjs', import.meta.url).pathname, '8145'], { stdio: 'ignore' });
for (let i = 0; i < 50 && !(await fetch(base + '/index.html').then(r => r.ok, () => false)); i++) await new Promise(r => setTimeout(r, 100));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas'] });
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } }), page = await ctx.newPage();
  page.on('pageerror', e => console.error('[pageerror]', e.message));
  await page.goto(`${base}/index.html?libs=local&multipoop&seed=1&lite`); await page.waitForFunction(() => window.__ready === true, null, { timeout: 120_000 });
  const view = async () => { await page.evaluate(() => { const e = document.querySelector('#mdpanel:not([hidden])') || document.querySelector('#mdbtn'); e.scrollIntoView({ block: 'center' }); }); };
  await page.locator('#mdbtn').click(); await page.locator('#mdnlist [data-n="9"]').click(); await view(); await page.locator('#mdvlist [data-id="d9"]').hover();
  await page.screenshot({ path: `${out}/panel-1-default98.png` });
  const set = async v => page.locator('#mdfairr').evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, String(v));
  await set(0); await view(); await page.locator('#mdvlist [data-id="d9~gem"]').hover(); await page.screenshot({ path: `${out}/panel-2-off-gem.png` });
  await page.locator('#mdvlist [data-id="d9~gum"]').hover(); await page.screenshot({ path: `${out}/panel-3-off-gum.png` });
  await set(96); await view(); await page.locator('#mdvlist [data-id="d9~gem"]').hover().catch(() => {}); await page.screenshot({ path: `${out}/panel-4-96.png` });
  await page.evaluate(() => localStorage.removeItem('prettydice.v1'));
} finally { await browser.close(); server.kill(); }
