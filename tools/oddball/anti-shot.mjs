// Screenshot read-down dice resting on chosen faces: node tools/oddball/anti-shot.mjs OUT_DIR id[:faceIdx,faceIdx] ...   (env ZOOM, EL; EL=1.2 looks down on the top)
// The result line (pd.faces) must equal the numeral seen on top.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
const args = process.argv.slice(2), out = args.shift();
const base = 'http://127.0.0.1:8127';
const server = spawn(process.execPath, [new URL('../../scripts/serve.mjs', import.meta.url).pathname, '8127'], { stdio: 'ignore' });
for (let i = 0; i < 50 && !(await fetch(base + '/index.html').then(r => r.ok, () => false)); i++) await new Promise(r => setTimeout(r, 100));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas'] });
try {
  for (const spec of args) {
    const [id, fl] = spec.split(':'), page = await browser.newPage({ viewport: { width: 700, height: 1000 } });
    page.on('pageerror', e => console.error('[pageerror]', e.message));
    await page.goto(`${base}/index.html?libs=local&oddball&lite&fair=0&seed=3&shape=${encodeURIComponent(id)}`);
    await page.waitForFunction(() => window.__ready && window.__pd, null, { timeout: 90_000 });
    await page.evaluate(async () => { await document.fonts.ready; window.__pd.simRoll({ rerolls: 6 }); });
    const labs = await page.evaluate(() => window.__pd.dice[0].labs), list = fl ? fl.split(',').map(t => t[0] === 'v' ? labs.indexOf(+t.slice(1)) : +t) : [0, 1];   // 'v3' = the face that gives result 3
    for (const fi of list) {
      const info = await page.evaluate(async ({ fi, zoom, el }) => {
        const pd = window.__pd, d = pd.dice[0];
        pd.poseDown(0, fi); pd.setView({ az: 0.5, el, zoom: zoom || 1 }); pd.pause(); pd.renderOnce();
        const hide = e => { if (e && e.tagName !== 'CANVAS' && e !== document.body && e !== document.documentElement) e.style.visibility = 'hidden'; };
        hide(document.elementFromPoint(350, 80)); [...document.querySelectorAll('div,span')].filter(e => /UI paused/.test(e.textContent) && !e.children.length).forEach(e => { e.style.visibility = 'hidden'; if (e.parentElement) e.parentElement.style.visibility = 'hidden'; });
        const c = document.getElementById('cap') || Object.assign(document.body.appendChild(document.createElement('div')), { id: 'cap' });
        c.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99;color:#fff;font:700 22px sans-serif;background:#000a;padding:4px 10px';
        c.textContent = 'result (pd.faces): ' + pd.faces[0] + '   expected: ' + d.labs[fi];
        return { want: d.labs[fi], got: pd.faces[0] };
      }, { fi, zoom: +(process.env.ZOOM || 0), el: +(process.env.EL || 1.0) });
      console.log(id, 'face', fi, JSON.stringify(info));
      await page.screenshot({ path: `${out}/${id.replace('~', '_')}-f${fi}.png`, clip: { x: 0, y: 0, width: 700, height: 470 } });
    }
    await page.close();
  }
} finally { await browser.close(); server.kill(); }
