// Per-die calibration of d7~gum against the engine, keeping the C3 symmetry: three depths (axis face, ring A, ring B). Usage: node tools/oddball/gum-calibrate.mjs [--rounds 4] [--per 1500] [--b 122] [--d 1.2409,1.0955,1]
import { measure, chi2, crit, ensureServer, stopServer, launch } from './engine-measure.mjs';
import { c3Points } from './gum.mjs';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const rounds = +opt('--rounds', 4), per = +opt('--per', 1500), b = +opt('--b', 122); let d = opt('--d', '1.2409,1.0955,1').split(',').map(Number);
const dirs = c3Points(77.87, b, 60), pack = dd => { const a = new Int16Array(21); dirs.forEach((n, i) => n.forEach((x, k) => { a[3 * i + k] = Math.round(x / [dd[0], dd[1], dd[1], dd[1], dd[2], dd[2], dd[2]][i] * 8192); })); return Buffer.from(a.buffer).toString('base64'); };
await ensureServer(); const browser = await launch(); let best = null;
try {
  for (let r = 0; r < rounds; r++) {
    const m = await measure(browser, 'd7~gum', { throws: per * 7, pages: 8, seed: 60 + r, override: { gum7: pack(d) } }), n = m.total, p = m.counts.slice(1).map(c => c / n * 7), c = chi2(m.counts), lim = crit(6);
    const cls = { top: [], A: [], B: [] }; m.faces.forEach(f => { if (f.lab == null) return; const z = f.n[2]; (z > 0.99 ? cls.top : z > 0 ? cls.A : cls.B).push(p[f.lab - 1]); });
    const avg = a => a.reduce((x, y) => x + y, 0) / a.length, rel = [avg(cls.top), avg(cls.A), avg(cls.B)];
    console.log(`round ${r}: depths ${d.map(x => x.toFixed(4))} chi2 ${c.toFixed(1)} (limit ${lim.toFixed(1)}) rel top/A/B ${rel.map(x => x.toFixed(3))} samples ${n}`);
    if (!best || c < best.c) best = { c, d: d.slice(), n, rel };
    d = d.map((x, i) => x * (1 + 0.6 * (rel[i] - 1))); const s = d[2]; d = d.map(x => x / s);
  }
  console.log(`best chi2 ${best.c.toFixed(1)} depths ${best.d.map(x => x.toFixed(4)).join(',')} (${best.n} samples)`);
} finally { await browser.close(); stopServer(); }
