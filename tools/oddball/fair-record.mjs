// Measure an approximated die in the engine and store its fairness record (chi2, samples, engine version) in src/oddball-fairness.js (FAIR_RECORDS).
// Usage: node tools/oddball/fair-record.mjs d7~gum d9~gem d7~prism [--throws 3000] [--pages 2] [--seed 90]   (throws = one die per throw, leaning and void rests thrown again; the record replaces the old one)
// Prints chi2, p, samples, the TV upper bound and the fairness percentage (src/oddball-fairness.js).
import { readFileSync, writeFileSync } from 'node:fs';
import { measure, chi2, crit, ensureServer, stopServer, launch } from './engine-measure.mjs';
import { FAIR_RECORDS, tvUpperBound, gammaP } from '../../src/oddball-fairness.js';
import { ENGINE_VERSION } from '../../src/engine-version.js';
const FILE = new URL('../../src/oddball-fairness.js', import.meta.url).pathname;
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? +args.splice(i, 2)[1] : d; };
const throws = opt('--throws', 3000), pages = opt('--pages', +(process.env.PD_WORKERS || 2)), seed = opt('--seed', 90);
await ensureServer(); const browser = await launch(); let recs = { ...FAIR_RECORDS };
try {
  for (const id of args) {
    const N = parseInt(id.slice(1), 10), kind = id.includes('~gum') ? 'gum' : id.includes('~gem') ? 'gem' : id.includes('~prism') ? 'prism' : null; if (!kind) { console.log(id + ': not an approximated die'); continue; }
    const t0 = Date.now(), m = await measure(browser, id, { throws, pages, seed }), c = chi2(m.counts), n = m.total, p = 1 - gammaP((N - 1) / 2, c / 2), tv = tvUpperBound(c, n, N);
    recs[`${kind}:${N}`] = [+c.toFixed(1), n, ENGINE_VERSION];
    console.log(`${id}: chi2 ${c.toFixed(1)} (limit ${crit(N - 1).toFixed(1)}, df ${N - 1}) p ${p.toFixed(3)} samples ${n} first-settle void rests ${m.voids} TV bound ${tv.toFixed(4)} fairness ${(100 * (1 - tv)).toFixed(1)}% ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    console.log('   counts ' + m.counts.slice(1).join(' '));
    const order = k => { const [a, b] = k.split(':'); return a + ':' + String(b).padStart(4, '0'); };
    const body = Object.keys(recs).sort((a, b) => order(a) < order(b) ? -1 : 1).map(k => `  ${JSON.stringify(k)}:${JSON.stringify(recs[k])}`).join(',\n');
    writeFileSync(FILE, readFileSync(FILE, 'utf8').replace(/export const FAIR_RECORDS = \{[\s\S]*?\n\};/, `export const FAIR_RECORDS = {\n${body}\n};`));
  }
} finally { await browser.close(); stopServer(); }
