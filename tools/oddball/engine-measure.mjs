// Measure the real engine's face frequencies for a tuned die with several pages in parallel (same throw loop as fairness.mjs --dice 1).
// measure('d29~gem', {throws, pages, seed, override}) -> {counts (index = label), faces:[{n:[x,y,z], lab}], ms}
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const PORT = process.env.PD_PORT || '8125'; export const base = 'http://127.0.0.1:' + PORT;
let server = null;
export async function ensureServer() {
  if (await fetch(base + '/index.html').then(r => r.ok, () => false)) return;
  server = spawn(process.execPath, [new URL('../../scripts/serve.mjs', import.meta.url).pathname, PORT], { stdio: 'ignore' });
  for (let i = 0; i < 50 && !(await fetch(base + '/index.html').then(r => r.ok, () => false)); i++) await new Promise(r => setTimeout(r, 100));
}
export const stopServer = () => server?.kill();
export async function launch() { return chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas'] }); }
export async function measure(browser, id, { throws = 2000, pages = 8, seed = 11, override = null } = {}) {
  const N = parseInt(id.slice(1), 10), counts = Array(N + 1).fill(0), t0 = Date.now(); let faces = null, voids = 0, total = 0;
  const per = Math.ceil(throws / pages);
  await Promise.all(Array.from({ length: pages }, async (_, k) => {
    const page = await browser.newPage({ viewport: { width: 700, height: 500 } });
    if (override) await page.addInitScript(([o, g]) => { globalThis[g] = o; }, [override, id.includes('~gum') ? '__GUM_OVERRIDE' : '__TUNED_OVERRIDE']);
    await page.goto(`${base}/index.html?libs=local&oddball&lite&seed=${seed * 100 + k}&fair=0&shape=custom&notation=1${id}`);
    await page.waitForFunction(() => window.__ready && window.__pd, null, { timeout: 90_000 });
    if (k === 0) faces = await page.evaluate(() => { const d = window.__pd.dice[0]; return d.faces.map((f, i) => ({ n: [f.n.x, f.n.y, f.n.z], lab: d.labs[i] })); });
    for (let t = 0; t < per; t++) {
      const r = await page.evaluate(() => { const pd = window.__pd, o = pd.simRoll({ rerolls: 0 }), v = o.dice.filter(d => d.label == null).length; let g = 0; for (; g < 6 && pd.leans.some(Boolean); g++) { pd.rerollLeansNow(); pd.settleRoll(); } return { v, labels: pd.faces }; });
      voids += r.v; r.labels.forEach(l => { if (l != null) { counts[l]++; total++; } });
    }
    await page.close();
  }));
  return { counts, faces, voids, total, ms: Date.now() - t0 };
}
export function chi2(counts) { const N = counts.length - 1, n = counts.slice(1).reduce((a, b) => a + b, 0), e = n / N; let c = 0; for (let k = 1; k <= N; k++) c += (counts[k] - e) ** 2 / e; return c; }
export const crit = k => { const z = 3.09, t = 2 / (9 * k); return k * Math.pow(1 - t + z * Math.sqrt(t), 3); };
