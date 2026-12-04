// Fairness harness for oddball dice (docs/design/oddball-dice-design.md, section 3).
// Boots ?oddball&lite&seed=S with 24 dice of one shape, loops pd.simRoll({rerolls:6}), and tests the final faces against uniform with chi-square.
// Usage: node tools/oddball/fairness.mjs d2 d5 d7 d24 [--min 100] [--seed 11] [--dice 24]   (min = samples per side; throws = ceil(min*N/24))
// Pass: chi2 < chi2_0.999(N-1), and with --dice 1 also a void-rest rate (first settle) below 2%. With several dice the rate is only reported: a die propped on another die with a cap down is a void rest too, and 24 dice crowd the tray. Run it both ways. A tool, not part of npm test.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? +args.splice(i, 2)[1] : d; };
const minPer = opt('--min', 100), seed0 = opt('--seed', 11), perThrow = opt('--dice', 24), shapes = args.length ? args : ['d2', 'd5', 'd7', 'd24'];
const base = 'http://127.0.0.1:' + (process.env.PD_PORT || '8125');
const CRIT = {1: 10.83, 2: 13.82, 4: 18.47, 6: 22.46, 17: 40.79, 23: 49.73, 29: 58.30, 119: 174.6};   // chi2_0.999 by degrees of freedom
const crit = k => CRIT[k] ?? (() => { const z = 3.09, t = 2 / (9 * k); return k * Math.pow(1 - t + z * Math.sqrt(t), 3); })();   // Wilson-Hilferty
let server = null;
if (!(await fetch(base + '/index.html').then(r => r.ok, () => false))) {
  server = spawn(process.execPath, [new URL('../../scripts/serve.mjs', import.meta.url).pathname, process.env.PD_PORT || '8125'], { stdio: 'ignore' });
  for (let i = 0; i < 50 && !(await fetch(base + '/index.html').then(r => r.ok, () => false)); i++) await new Promise(r => setTimeout(r, 100));
}
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas'] });
let allOk = true;
try {
  for (const id of shapes) {
    const N = parseInt(id.slice(1), 10), throws = Math.ceil(minPer * N / perThrow), page = await browser.newPage({ viewport: { width: 900, height: 700 } });
    if (process.env.PD_SPHERE) await page.addInitScript(o => { globalThis.__SPHERE_OVERRIDE = o; }, JSON.parse(process.env.PD_SPHERE));   // sphere-die geometry override, e.g. PD_SPHERE='{"dc":0.8,"fan":1.2,"spike":0.1}'
    page.on('pageerror', e => console.error(`[pageerror] ${e.message}`));
    await page.goto(`${base}/index.html?libs=local&oddball&lite&seed=${seed0}&fair=0&shape=custom&notation=${perThrow}${id}`);
    await page.waitForFunction(() => window.__ready && window.__pd, null, { timeout: 60_000 });
    const counts = Array(N + 1).fill(0); let first = 0, other = 0, left = 0, dice = 0, t0 = Date.now();
    for (let t = 0; t < throws; t++) {
      const r = await page.evaluate(() => {   // first settle, then re-roll leaning dice (void rests included) until none are left
        const pd = window.__pd, o = pd.simRoll({ rerolls: 0 }), voidFirst = o.dice.filter(d => d.label == null).length, leanFirst = o.leans;
        let g = 0; for (; g < 6 && pd.leans.some(Boolean); g++) { pd.rerollLeansNow(); pd.settleRoll(); }
        const dd = pd.faces; return { voidFirst, leanFirst, leans: pd.leans.filter(Boolean).length, labels: dd }; });
      first += r.voidFirst; other += r.leanFirst; left += r.leans; dice += r.labels.length;
      r.labels.forEach(l => { if (l != null) counts[l]++; });
    }
    const vlog = await page.evaluate(() => [...window.__pd.voidLog]), capN = vlog.filter(z => z > 0.5).length, settles = dice + vlog.length;   // clean void rests thrown again by finishRoll: facets that face an end (|n.z| > 0.5: the flat cap, a fan facet or the polar sphere patch) and the other void facets, per settle
    const capRate = capN / settles, voidRate = (vlog.length - capN) / settles;
    const n = counts.reduce((a, b) => a + b, 0) - counts[0], exp = n / N; let chi = 0; for (let k = 1; k <= N; k++) chi += (counts[k] - exp) ** 2 / exp;
    const c = crit(N - 1), rate = first / dice, ok = chi < c && (perThrow > 1 || rate < 0.02); allOk &&= ok;
    console.log(`${id}: samples ${n} (${throws} throws, ${((Date.now() - t0) / 1000).toFixed(0)} s) chi2 ${chi.toFixed(1)} < ${c.toFixed(1)} (df ${N - 1}) void rate ${(rate * 100).toFixed(2)}% (all leans on first settle ${(other / dice * 100).toFixed(1)}%) end rests ${(capRate * 100).toFixed(2)}% side-band void rests ${(voidRate * 100).toFixed(2)}% (per settle) final leans ${left} -> ${ok ? 'PASS' : 'FAIL'}`);
    console.log(`   counts ${counts.slice(1).join(' ')}`);
    await page.close();
  }
} finally { await browser.close(); server?.kill(); }
process.exitCode = allOk ? 0 : 1;
