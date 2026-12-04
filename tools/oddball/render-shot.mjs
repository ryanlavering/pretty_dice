// Full (non-lite) render screenshots, many shapes per page boot:
//   node tools/oddball/render-shot.mjs OUT_DIR id[:face,face] ...   (faces: index or v<result>; also writes OUT_DIR/results.jsonl for sheet.py)   env EL (default 1.0; 1.5 = near top-down), ZOOM, AZ, LITE=1, W/H tile size
// Faces: index, or 'v3' = the face that gives result 3. Caption shows result line vs numeral expected on top.
// Boots once with the first shape, then switches shapes in-page (state.shape + buildDice).
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { appendFileSync } from 'node:fs';
const args = process.argv.slice(2), out = args.shift();
const lite = process.env.LITE === '1', base = 'http://127.0.0.1:8128';
const server = spawn(process.execPath, [new URL('../../scripts/serve.mjs', import.meta.url).pathname, '8128'], { stdio: 'ignore' });
for (let i = 0; i < 50 && !(await fetch(base + '/index.html').then(r => r.ok, () => false)); i++) await new Promise(r => setTimeout(r, 100));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-accelerated-2d-canvas'] });
try {
  const page = await browser.newPage({ viewport: { width: 700, height: 1000 } });
  page.on('pageerror', e => console.error('[pageerror]', e.message));
  page.on('console', m => { if (m.type() === 'error') console.error('[console]', m.text().slice(0, 300)); });
  const first = args[0].split(':')[0];
  await page.goto(`${base}/index.html?libs=local&oddball${lite ? '&lite' : ''}&seed=3&shape=${encodeURIComponent(first)}`);
  await page.waitForFunction(() => window.__ready && window.__pd, null, { timeout: 600_000 });
  for (const spec of args) {
    const [id, fl] = spec.split(':'), t0 = Date.now();
    await page.evaluate(async ({ id, st }) => { const pd = window.__pd; await document.fonts.ready; const changed = Object.entries(st).some(([k, v]) => pd.state[k] !== v); Object.assign(pd.state, st); if (pd.state.shape !== id || changed) { pd.state.shape = id; pd.state.notation = id; pd.buildDice(); } }, { id, st: JSON.parse(process.env.STATE || '{}') });   // STATE='{"d6Style":"numbers"}' sets look keys first
    const labs = await page.evaluate(() => window.__pd.dice[0].labs);
    const list = fl ? fl.split(',').map(t => t[0] === 'v' ? labs.indexOf(+t.slice(1)) : +t) : [0];
    for (const [li, fi] of list.entries()) {
      const info = await page.evaluate(async ({ fi, zoom, el, az, rr }) => {
        const pd = window.__pd, d = pd.dice[0];
        pd.simRoll({ rerolls: rr }); pd.poseDown(0, fi); pd.setView({ az, el, zoom: zoom || 1 }); pd.pause(); pd.renderOnce();
        const hide = e => { if (e && e.tagName !== 'CANVAS' && e !== document.body && e !== document.documentElement) e.style.visibility = 'hidden'; };
        hide(document.elementFromPoint(350, 80)); [...document.querySelectorAll('div,span')].filter(e => /UI paused/.test(e.textContent) && !e.children.length).forEach(e => { e.style.visibility = 'hidden'; if (e.parentElement) e.parentElement.style.visibility = 'hidden'; });
        const c = document.getElementById('cap') || Object.assign(document.body.appendChild(document.createElement('div')), { id: 'cap' });
        c.style.cssText = 'position:fixed;left:8px;top:8px;z-index:99;color:#fff;font:700 22px sans-serif;background:#000a;padding:4px 10px';
        c.textContent = d.name + ' rest face ' + fi + ' | result (pd.faces): ' + pd.faces[0] + ' | expected on top: ' + d.labs[fi];
        return { want: d.labs[fi], got: pd.faces[0], read: pd.SHAPES[pd.state.shape].read || null };
      }, { fi, zoom: +(process.env.ZOOM || 0), el: +(process.env.EL || 1.0), az: +(process.env.AZ || 0.5), rr: +(process.env.REROLLS || 0) });
      console.log(id, 'face', fi, JSON.stringify(info), ((Date.now() - t0) / 1000).toFixed(0) + 's');
      const file = `${id.replace('~', '_')}-${fl ? fl.split(',')[li] : 'f' + fi}.png`;
      await page.screenshot({ path: `${out}/${file}`, clip: { x: 0, y: 0, width: 700, height: 520 } });
      appendFileSync(`${out}/results.jsonl`, JSON.stringify({ id, file, face: fi, want: info.want, got: info.got, read: info.read }) + '\n');
    }
  }
} finally { await browser.close(); server.kill(); }
