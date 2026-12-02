// Screenshot oddball dice: node tools/oddball/shot.mjs OUT_DIR d2 d5 ...  (uses the test server on 8126; paused showcase view, and a rolled pose with --roll)
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const args = process.argv.slice(2), roll = args.includes('--roll'), rest = args.filter(a => a !== '--roll'), out = rest.shift(), ids = rest;
const base = 'http://127.0.0.1:8126';
const server = spawn(process.execPath, [new URL('../../scripts/serve.mjs', import.meta.url).pathname, '8126'], { stdio: 'ignore' });
for (let i = 0; i < 50 && !(await fetch(base + '/index.html').then(r => r.ok, () => false)); i++) await new Promise(r => setTimeout(r, 100));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas'] });
try {
  for (const id of ids) {
    const page = await browser.newPage({ viewport: { width: 700, height: 1000 } });
    page.on('pageerror', e => console.error('[pageerror]', e.message));
    await page.goto(`${base}/index.html?libs=local&oddball&lite&seed=3&shape=${id}`);
    await page.waitForFunction(() => window.__ready && window.__pd, null, { timeout: 90_000 });
    await page.evaluate(async roll => { const pd = window.__pd; await document.fonts.ready; if (roll) pd.simRoll({ rerolls: 6 }); else pd.setView({ az: 0.5, el: 0.2 }); pd.pause(); pd.renderOnce(); }, roll);
    await page.screenshot({ path: `${out}/${id}${roll ? '-roll' : ''}.png` }); await page.close();
  }
} finally { await browser.close(); server.kill(); }
