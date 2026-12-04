// Full-render (non-lite) boot time of dice: node tools/oddball/boot-time.mjs d61 d97 'd97~mapped' ...  (time from navigation to window.__ready, swiftshader)
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const base = 'http://127.0.0.1:8127', server = spawn(process.execPath, [new URL('../../scripts/serve.mjs', import.meta.url).pathname, '8127'], { stdio: 'ignore' });
for (let i = 0; i < 50 && !(await fetch(base + '/index.html').then(r => r.ok, () => false)); i++) await new Promise(r => setTimeout(r, 100));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas'] });
try { for (const id of process.argv.slice(2)) { const page = await browser.newPage({ viewport: { width: 700, height: 900 } }); const t = Date.now();
  await page.goto(`${base}/index.html?libs=local&oddball&fair=0&seed=5${process.env.LITE ? '&lite' : ''}&shape=${encodeURIComponent(id)}`); await page.waitForFunction(() => window.__ready && window.__pd, null, { timeout: 120_000 });
  console.log(`${id}: boot ${((Date.now() - t) / 1000).toFixed(1)} s (full render)`); await page.close(); } } finally { await browser.close(); server.kill(); }
