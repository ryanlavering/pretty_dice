// Engine contact-order bias baseline (docs/design/oddball-dice-design.md, "Engine contact-order fix").
// One die per throw, fixed seeds, lite render, several pages in parallel. Reports chi2 (0.999 limit), max per-face relative deviation, void rate on the first settle and the first-settle time (simT) mean / p10 / p90.
// Usage: node tools/oddball/engine-bias.mjs [--mult 100] [--min-throws 2000] [--pages 12] [--seed 11] [id ...]   (id = notation after the 1, e.g. d97~gem; default = the nine baseline dice)
import { ensureServer, stopServer, launch, chi2, crit, base } from './engine-measure.mjs';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? +args.splice(i, 2)[1] : d; };
const mult = opt('--mult', 100), minThrows = opt('--min-throws', 2000), pages = opt('--pages', 12), seed = opt('--seed', 11);
const qI = args.indexOf('--q'), xq = qI >= 0 ? args.splice(qI, 2)[1] : '';   // extra query string, e.g. nostab
const coI = args.indexOf('--co'), co = coI >= 0 ? args.splice(coI, 2)[1] : null;   // ?co= contact-order switch: 0 none, sym, perm, sym,perm (default of the app)
const ids = args.length ? args : ['d6', 'd20', 'd2', 'd11', 'd29', 'd37~gem', 'd97~gem', 'd97', 'd7'];
await ensureServer(); const browser = await launch();
try {
  for (const id of ids) {
    const N = parseInt(id.slice(1), 10), throws = Math.max(mult * N, minThrows), per = Math.ceil(throws / pages), counts = Array(N + 1).fill(0), times = []; let voids = 0, t0 = Date.now();
    await Promise.all(Array.from({ length: pages }, async (_, k) => {
      const page = await browser.newPage({ viewport: { width: 700, height: 500 } });
      page.on('pageerror', e => console.error(`[pageerror] ${e.message}`));
      await page.goto(`${base}/index.html?libs=local&oddball&lite&fair=0&seed=${seed * 100 + k}&shape=custom&notation=1${id}${co != null ? '&co=' + co : ''}${xq ? '&' + xq : ''}`);
      await page.waitForFunction(() => window.__ready && window.__pd, null, { timeout: 90_000 });
      for (let t = 0; t < per; t++) {
        const r = await page.evaluate(() => { const pd = window.__pd, o = pd.simRoll({ rerolls: 0 }), v = o.dice.filter(d => d.label == null).length, simT = o.simT; let g = 0; for (; g < 6 && pd.leans.some(Boolean); g++) { pd.rerollLeansNow(); pd.settleRoll(); } return { v, simT, labels: pd.faces }; });
        voids += r.v; times.push(r.simT); r.labels.forEach(l => { if (l != null) counts[l]++; });
      }
      await page.close();
    }));
    const n = counts.slice(1).reduce((a, b) => a + b, 0), e = n / N, c = chi2(counts), lim = crit(N - 1);
    const maxDev = Math.max(...counts.slice(1).map(x => Math.abs(x - e) / e)), s = times.sort((a, b) => a - b), q = p => s[Math.floor(p * (s.length - 1))];
    const cnt = counts.slice(1), top = cnt.indexOf(Math.max(...cnt)) + 1;
    console.log(`${id}\tN ${N}\tthrows ${per * pages}\tsamples ${n}\tchi2 ${c.toFixed(1)} (limit ${lim.toFixed(1)}) ${c < lim ? 'PASS' : 'FAIL'}\tchi2/df ${(c / (N - 1)).toFixed(2)}\tmaxdev ${(maxDev * 100).toFixed(1)}%\tface1 ${(counts[1] / e * 100 - 100).toFixed(1)}%\tvoid1st ${(voids / (per * pages) * 100).toFixed(2)}%\tsimT mean ${(s.reduce((a, b) => a + b, 0) / s.length).toFixed(3)} p10 ${q(.1).toFixed(2)} p90 ${q(.9).toFixed(2)}\t${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
} finally { await browser.close(); stopServer(); }
