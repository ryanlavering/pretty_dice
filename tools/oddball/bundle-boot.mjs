// Pre-publish check: build the single-file artifact, open dist/pretty-dice-artifact.html through file:// and fail on any page error / console error,
// a missing More dice button, or a More dice panel that does not open. Usage: node tools/oddball/bundle-boot.mjs [--no-build]
// It then boots the BUNDLE with d7 and d5 and asserts the edge-straddling plan is non-empty (a lost export, e.g. NUM_MARGIN, turns every value into a fallback with no error), and that the 6/9 underline
// mark changes the ink of a d20 atlas (UL_THICK etc. survive). (a multi-declarator `export const A=.., B=..` line once broke the bundle: build-static.py exports only the first name, so the page died at boot).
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
  for (const id of ['d7', 'd5']) {   // the straddle plan in the bundle
    await p.goto('file://' + root + '/dist/pretty-dice-artifact.html?lite&seed=3&shape=custom&notation=1' + id);
    await p.waitForFunction(() => window.__pd && window.__pd.dice && window.__pd.dice.length, null, { timeout: 90000 }).catch(e => errs.push(id + ': no dice: ' + e.message));
    const st = await p.evaluate(() => { const d = window.__pd.dice[0]; return d && d.straddle ? { n: d.straddle.n, fb: d.straddle.fallback.length } : null; });
    if (!st || !(st.n > 0)) errs.push(`${id}: straddle plan empty in the bundle (${JSON.stringify(st)}): a lost export?`);
  }
  await p.goto('file://' + root + '/dist/pretty-dice-artifact.html?lite&fair=0&seed=3&shape=custom&notation=1d7~gem');   // owner checks in the bundle: d7~gem builds, gum is listed for N 5..13, d9 resolves to the gem when its record passes
  await p.waitForFunction(() => window.__pd && window.__pd.dice && window.__pd.dice.length, null, { timeout: 90000 }).catch(e => errs.push('d7~gem: no dice: ' + e.message));
  const own = await p.evaluate(() => { const pd = window.__pd, ids = n => pd.variantList(pd.SHAPES, n, 0).map(v => v.id); return { gem7: pd.dice[0] && pd.dice[0].name, nf: pd.dice[0] && pd.dice[0].faces.length, gum: [5, 7, 9, 11, 13].map(n => ids(n).includes('d' + n + '~gum')), gem7list: ids(7).includes('d7~gem') }; });
  if (!own.nf || !own.gum.every(Boolean) || !own.gem7list) errs.push('gum / d7~gem missing in the bundle: ' + JSON.stringify(own));
  await p.goto('file://' + root + '/dist/pretty-dice-artifact.html?lite&fair=96&seed=3&shape=custom&notation=1d9');
  await p.waitForFunction(() => window.__pd && window.__pd.dice && window.__pd.dice.length, null, { timeout: 90000 }).catch(e => errs.push('d9: no dice: ' + e.message));
  const d9 = await p.evaluate(() => window.__pd.parseNotation('d9', true).terms[0].variant);
  if (d9 !== 'gem') errs.push('d9 does not resolve to the gem at a 96% setting in the bundle (got ' + d9 + ')');
  await p.goto('file://' + root + '/dist/pretty-dice-artifact.html?lite&seed=3&shape=custom&notation=1d20');   // the underline mark in the bundle
  await p.waitForFunction(() => window.__pd && window.__pd.dice && window.__pd.dice.length, null, { timeout: 90000 }).catch(e => errs.push('d20: no dice: ' + e.message));
  const ink = await p.evaluate(async () => { const pd = window.__pd, out = {}; for (const mark of ['none', 'underline']) { pd.state.numMark = mark; pd.state.shape = 'd20'; pd.state.notation = 'd20'; await pd.buildDice();
      const c = pd.dice[0].atlas.mask.image, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 0; i < d.length; i += 4) k += d[i] + d[i + 1] + d[i + 2]; out[mark] = k; } return out; });
  if (!(ink.underline !== ink.none)) errs.push('d20 underline mark (6 and 9) leaves the atlas unchanged in the bundle: ' + JSON.stringify(ink));
} finally { await b.close(); }
if (errs.length) { console.error('BUNDLE BOOT FAILED:\n' + errs.slice(0, 8).join('\n')); process.exit(1); }
console.log('bundle boot ok');
