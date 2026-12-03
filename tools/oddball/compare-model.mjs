// Compare harness counts with the quasi-static model for a tuned die: node tools/oddball/compare-model.mjs d29~tuned counts.log
// counts.log = output of fairness.mjs (the "counts" line). Prints per-label model p, measured p, and the correlation / worst gap.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { unpack, assess } from './tuned-model.mjs';
const [id, log] = process.argv.slice(2), N = parseInt(id.slice(1), 10);
const { TUNED } = await import('../../src/oddball-tuned.js');
const planes = unpack(TUNED[N]), a = assess(planes, 400000);
const counts = readFileSync(log, 'utf8').split('\n').find(l => l.includes('counts')).trim().split(/\s+/).slice(1).map(Number), tot = counts.reduce((x, y) => x + y, 0);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage(); await page.goto(`http://127.0.0.1:8125/index.html?libs=local&oddball&lite&seed=11&shape=custom&notation=1${id}`);
await page.waitForFunction(() => window.__ready && window.__pd, null, { timeout: 60_000 });
const faces = await page.evaluate(() => { const d = window.__pd.dice[0]; return d.faces.map((f, i) => [f.n.x, f.n.y, f.n.z, d.labs[i]]); });
await browser.close();
const rows = faces.map(([x, y, z, lab]) => { let best = -1, bd = -2; planes.forEach((p, j) => { const c = p.n[0] * x + p.n[1] * y + p.n[2] * z; if (c > bd) { bd = c; best = j; } }); return { lab, model: a.p[best] * N, meas: counts[lab - 1] / tot * N }; });
const mm = rows.reduce((s, r) => s + r.model, 0) / N, me = rows.reduce((s, r) => s + r.meas, 0) / N;
let sxy = 0, sxx = 0, syy = 0, gap = 0, chiMod = 0; rows.forEach(r => { sxy += (r.model - mm) * (r.meas - me); sxx += (r.model - mm) ** 2; syy += (r.meas - me) ** 2; gap = Math.max(gap, Math.abs(r.meas - r.model)); const e = r.model * tot / N; chiMod += (counts[r.lab - 1] - e) ** 2 / e; });
console.log(`${id}: model maxRel ${(a.maxRel * 100).toFixed(2)}%, measured total ${tot}; corr(model,meas) ${(sxy / Math.sqrt(sxx * syy)).toFixed(2)} (model spread sd ${Math.sqrt(sxx / N).toFixed(3)}); worst |meas-model| (x1/N) ${gap.toFixed(2)}; chi2 of counts vs MODEL probabilities ${chiMod.toFixed(1)} (df ${N - 1})`);
console.log(rows.sort((p, q) => p.lab - q.lab).map(r => `${r.lab}:${r.model.toFixed(2)}/${r.meas.toFixed(2)}`).join(' '));
