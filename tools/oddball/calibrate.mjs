// Calibrate tuned dice against the real engine: node tools/oddball/calibrate.mjs 11 29 [--rounds 4] [--per 1200] [--pages 8] [--gain 1]
// Each round: measure face frequencies in the engine (per = throws per face), nudge every plane depth by the measured excess, repeat; keeps the best round. Writes src/oddball-tuned.js.
import { measure, chi2, crit, ensureServer, stopServer, launch } from './engine-measure.mjs';
import { unpack, pack, assess, readTable, writeTable } from './tuned-model.mjs';
import { ENGINE_VERSION } from '../../src/engine-version.js';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? +args.splice(i, 2)[1] : d; };
const rounds = opt('--rounds', 4), per = opt('--per', 1200), pages = opt("--pages", +(process.env.PD_WORKERS || 8)), gain0 = opt('--gain', 1), Ns = args.map(Number);
await ensureServer(); const browser = await launch(); const { table, meta } = await readTable();
try {
  for (const N of Ns) {
    const id = `d${N}~tuned`; let planes = unpack(table[N]), best = null, gain = gain0, t0 = Date.now(), done = 0, prevChi = Infinity;
    for (let r = 0; r < rounds; r++) {
      const m = await measure(browser, id, { throws: per * N, pages, seed: 40 + r, override: { [N]: pack(planes) } }); done++;
      const n = m.total, p = m.counts.slice(1).map(c => c / n * N), c = chi2(m.counts), lim = crit(N - 1);
      // label -> plane by nearest normal
      const idx = m.faces.map(f => { let b = -1, bd = -2; planes.forEach((q, j) => { const d = q.n[0] * f.n[0] + q.n[1] * f.n[1] + q.n[2] * f.n[2]; if (d > bd) { bd = d; b = j; } }); return b; });
      const rel = Array(N).fill(1); m.faces.forEach((f, i) => { rel[idx[i]] = p[f.lab - 1]; });
      const maxRel = Math.max(...rel.map(x => Math.abs(x - 1)));
      console.log(`d${N} round ${r}: chi2 ${c.toFixed(1)} (limit ${lim.toFixed(1)}) max|pN-1| ${(maxRel * 100).toFixed(1)}% samples ${n} ${((Date.now() - t0) / 1000).toFixed(0)} s`);
      if (!best || c < best.c) best = { c, planes, maxRel, round: r };
      if (c < lim * 0.5 && r >= 1) break;
      if (c > prevChi) gain *= 0.6; prevChi = c;
      planes = planes.map((q, j) => ({ n: q.n, d: q.d * (1 + gain * 0.12 * (rel[j] - 1)) }));   // excess of a face -> push its plane out
    }
    table[N] = pack(best.planes); const a = assess(unpack(table[N]), 100000); meta[N] = [Math.round(a.maxRel * 1000), Math.round(a.minInr * 1000), Date.now() - t0, done, Math.round(best.maxRel * 1000)];
    console.log(`d${N}: kept round ${best.round}, chi2 ${best.c.toFixed(1)}, ${((Date.now() - t0) / 1000).toFixed(0)} s total, model maxRel ${(a.maxRel * 100).toFixed(1)}%`);
    writeTable(table, meta, undefined, null, { [N]: ENGINE_VERSION });
  }
} finally { await browser.close(); stopServer(); }
