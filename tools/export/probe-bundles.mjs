// Can the BUILT bundles export? (1) the offline single file through file:// (no network at all), (2) the artifact build under the artifact-like CSP
// (script-src 'unsafe-inline' + the CDNs; the CDN requests are answered from vendor/). Usage: node tools/export/probe-bundles.mjs [rootDir]   (rootDir holds dist/ and vendor/)
import { createRequire } from 'module';
import fs from 'node:fs';
const root = process.argv[2] || process.cwd();
const { chromium } = createRequire(root + '/package.json')('playwright');
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const res = {};
const run = async (name, setup, url, ctxOpts = {}) => {
  const ctx = await b.newContext(ctxOpts), p = await ctx.newPage(), errs = []; p.on('pageerror', e => errs.push('pageerror ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
  await setup(p); await p.goto(url); await p.waitForFunction(() => window.__ready && window.__pd, null, { timeout: 120000 });
  const r = await p.evaluate(() => window.__pd.exportSolid({}).then(r => ({ ok: true, tri: r.stats.triangles, wt: r.stats.watertight, ms: r.stats.ms }), e => ({ ok: false, err: String(e && e.message || e) })));
  res[name] = { ...r, errs }; await ctx.close();
};
await run('offline file://', async () => {}, 'file://' + root + '/dist/pretty-dice-offline.html?lite&seed=3&shape=d20');
const CSP = "script-src 'unsafe-inline' https://cdn.jsdelivr.net https://cdnjs.cloudflare.com";
const html = fs.readFileSync(root + '/dist/pretty-dice-artifact.html', 'utf8');
const V = root + '/vendor/';
const map = [['three@0.160.0/build/three.module.js', 'three/build/three.module.js'], ['cannon-es@0.20.0/dist/cannon-es.js', 'cannon-es/dist/cannon-es.js'], ['manifold-3d@3.5.5/manifold.js', 'manifold-3d/manifold.js']];
for (const withWasmEval of (process.env.OFFLINE_ONLY ? [] : [false, true])) {
  const csp = withWasmEval ? CSP.replace("'unsafe-inline'", "'unsafe-inline' 'wasm-unsafe-eval'") : CSP;
  await run('artifact CSP' + (withWasmEval ? " + 'wasm-unsafe-eval'" : ' (no wasm-unsafe-eval)'), async p => {
    await p.route('https://artifact.test/**', r => r.fulfill({ status: 200, contentType: 'text/html', headers: { 'Content-Security-Policy': csp }, body: html }));
    await p.route('https://cdn.jsdelivr.net/**', r => { const u = r.request().url(); const m = map.find(([k]) => u.includes(k)); if (m) return r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(V + m[1]) }); if (/examples\/jsm\//.test(u)) { const f = V + 'three/examples/jsm/' + u.split('examples/jsm/')[1]; if (fs.existsSync(f)) return r.fulfill({ status: 200, contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync(f) }); } r.abort(); });
    await p.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  }, 'https://artifact.test/?lite&seed=3&shape=d20');
}
console.log(JSON.stringify(res, null, 1)); await b.close();
