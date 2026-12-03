// Pre-publish check: build the single-file artifact, open dist/pretty-dice-artifact.html through file:// and fail on any page error / console error,
// a missing More dice button, or a More dice panel that does not open. Usage: node tools/oddball/bundle-boot.mjs [--no-build]
// (a multi-declarator `export const A=.., B=..` line once broke the bundle: build-static.py exports only the first name, so the page died at boot).
import { createRequire } from 'module';
import { execFileSync } from 'child_process';
import path from 'path';
import { fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const { chromium } = createRequire(root + '/package.json')('playwright');
if (!process.argv.includes('--no-build')) execFileSync('python3', ['scripts/build-static.py', '--artifact'], { cwd: root, stdio: 'pipe' });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errs = [];
try {
  const p = await b.newPage(); p.on('pageerror', e => errs.push('pageerror: ' + e)); p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto('file://' + root + '/dist/pretty-dice-artifact.html?lite&seed=3&notation=d7');
  await p.waitForFunction(() => window.__pd, null, { timeout: 90000 }).catch(e => errs.push('no __pd: ' + e.message));
  const body = await p.evaluate(() => document.body.innerText);
  const btn = p.locator('#mdbtn'); if (!(await btn.count())) errs.push('More dice button missing'); else if (!/More dice/.test(body)) errs.push('More dice text missing');
  else { await btn.click().catch(e => errs.push('More dice click: ' + e.message)); if (!(await p.locator('#mdpanel').isVisible().catch(() => false))) errs.push('More dice panel did not open'); }
} finally { await b.close(); }
if (errs.length) { console.error('BUNDLE BOOT FAILED:\n' + errs.slice(0, 8).join('\n')); process.exit(1); }
console.log('bundle boot ok');
