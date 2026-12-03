// Apron visual check (pass 6a): full (non-lite) render of dice resting on the low apron.
//   node tools/oddball/apron-shot.mjs OUT_DIR [walls=all]  ->  one PNG per case x view (desktop 1280x800, phone 390x844, top-down)
// For each case it rolls (seeded) until at least one die rests beyond the old tray edge (or gives up after 12 seeds) and reports it.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const [out, walls = 'all'] = process.argv.slice(2);
const base = 'http://127.0.0.1:8129';
const server = spawn(process.execPath, [new URL('../../scripts/serve.mjs', import.meta.url).pathname, '8129'], { stdio: 'ignore' });
for (let i = 0; i < 50 && !(await fetch(base + '/index.html').then(r => r.ok, () => false)); i++) await new Promise(r => setTimeout(r, 100));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas'] });
const cases = [['d6', '6d6'], ['d20', '6d20'], ['d7', '5d7'], ['d2', '4d2'], ['d48', '3d48'], ['mixed', '2d6+2d20+d12+d2']];
const views = [['desktop', 1280, 800, null], ['phone', 390, 844, null], ['top', 900, 800, 1.5]];
try {
  for (const [name, nota] of cases) for (const [vn, w, h, el] of views) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    page.on('pageerror', e => console.error('[pageerror]', e.message));
    const shape = 'custom';
    await page.goto(`${base}/index.html?libs=local&oddball&seed=1&walls=${walls}&shape=${shape}&notation=${encodeURIComponent(nota)}`);
    await page.waitForFunction(() => window.__ready && window.__pd, null, { timeout: 300_000 });
    const info = await page.evaluate(async ({ el }) => {
      const pd = window.__pd; await document.fonts.ready; let best = null;
      for (let k = 0; k < 12; k++) { pd.simRoll({ rerolls: 3 }); const hx = pd.rollHalf.x, hz = pd.rollHalf.z; const out = pd.bodies.map(b => Math.max(Math.abs(b.position.x) - hx, Math.abs(b.position.z) - hz)); const m = Math.max(...out); if (!best || m > best.m) best = { m, k }; if (m > 0.4) break; }
      if (el) pd.setView({ el });
      pd.pause(); pd.renderOnce();
      return { beyond: +(best.m).toFixed(2), tries: best.k + 1, rollHalf: pd.rollHalf, n: pd.bodies.length };
    }, { el });
    console.log(name, vn, JSON.stringify(info));
    await page.screenshot({ path: `${out}/apron-${walls}-${name}-${vn}.png` });
    await page.close();
  }
} finally { await browser.close(); server.kill(); }
