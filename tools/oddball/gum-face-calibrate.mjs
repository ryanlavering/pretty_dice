// Per-FACE calibration of d7~gum against the engine (seven depths; the C3 closure of the face directions stays, the depths may differ within a ring: the engine breaks the three-fold symmetry through its collider order).
// Usage: node tools/oddball/gum-face-calibrate.mjs [--rounds 3] [--per 3000] [--b 122] [--d 1.2616,1.1650,1.1650,1.1650,1,1,1] [--write]   (--write stores the best round in src/oddball.js)
import { readFileSync, writeFileSync } from 'node:fs';
import { measure, chi2, crit, ensureServer, stopServer, launch } from './engine-measure.mjs';
import { c3Points } from './gum.mjs';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const rounds = +opt('--rounds', 3), per = +opt('--per', 3000), b = +opt('--b', 122); let d = opt('--d', '1.2616,1.1650,1.1650,1.1650,1,1,1').split(',').map(Number);
const dirs = c3Points(77.87, b, 60), pack = dd => { const a = new Int16Array(21); dirs.forEach((n, i) => n.forEach((x, k) => { a[3 * i + k] = Math.round(x / dd[i] * 8192); })); return Buffer.from(a.buffer).toString('base64'); };
await ensureServer(); const browser = await launch(); let best = null;
try {
  for (let r = 0; r < rounds; r++) {
    const m = await measure(browser, 'd7~gum', { throws: per * 7, pages: 8, seed: 70 + r, override: { gum7: pack(d) } }), n = m.total, p = m.counts.slice(1).map(c => c / n * 7), c = chi2(m.counts), lim = crit(6);
    const rel = Array(7).fill(1); m.faces.forEach(f => { if (f.lab == null) return; let bi = 0, bd = -2; dirs.forEach((q, j) => { const t = q[0] * f.n[0] + q[1] * f.n[1] + q[2] * f.n[2]; if (t > bd) { bd = t; bi = j; } }); rel[bi] = p[f.lab - 1]; });
    console.log(`round ${r}: depths ${d.map(x => x.toFixed(4))} chi2 ${c.toFixed(1)} (limit ${lim.toFixed(1)}) rel ${rel.map(x => x.toFixed(3))} samples ${n}`);
    if (!best || c < best.c) best = { c, d: d.slice(), n };
    d = d.map((x, i) => x * (1 + 0.6 * (rel[i] - 1))); const s = d[4]; d = d.map(x => x / s);
  }
  console.log(`best chi2 ${best.c.toFixed(1)} depths ${best.d.map(x => x.toFixed(4)).join(',')} (${best.n} samples)`);
  if (args.includes('--write')) { const f = new URL('../../src/oddball.js', import.meta.url).pathname, s = readFileSync(f, 'utf8'), b64 = pack(best.d); writeFileSync(f, s.replace(/export const GUM=\{gum7:'[^']*'\};/, `export const GUM={gum7:'${b64}'};`)); console.log('written', b64); }
} finally { await browser.close(); stopServer(); }
