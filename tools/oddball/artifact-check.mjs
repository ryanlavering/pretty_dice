// Boot dist/pretty-dice-artifact.html from file:// (CDN libraries) and roll each oddball once: node tools/oddball/artifact-check.mjs
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
const file = pathToFileURL(new URL('../../dist/pretty-dice-artifact.html', import.meta.url).pathname).href;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas'] });
const page = await browser.newPage({ viewport: { width: 900, height: 700 } }), errs = [];
page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await page.goto(file + '?lite&seed=2'); await page.waitForFunction(() => window.__ready && window.__pd, null, { timeout: 90_000 });
const out = await page.evaluate(async () => { const pd = window.__pd, r = {}; for (const id of ['d2', 'd3', 'd5', 'd7', 'd18', 'd24', 'd30', 'd120']) { pd.state.shape = id; await pd.buildDice(); const o = pd.simRoll({ rerolls: 6 }); r[id] = o.main; } return r; });
console.log(JSON.stringify(out), errs.length ? 'ERRORS ' + JSON.stringify(errs.slice(0, 3)) : 'no errors');
await browser.close();
