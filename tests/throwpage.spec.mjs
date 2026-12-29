// PD-479: the throw page (index.html?throw=1) in a frame of another page of the same address: the postMessage protocol, true faces, and nothing saved.
import { test, expect } from './helpers/app.mjs';
import { throwSummary } from '../src/throwpage.js';

const HOST = '/tests/helpers/throw-host.html';
const msgs = page => page.evaluate(() => window.msgs);
const got = (page, pd, id) => page.waitForFunction(([pd, id]) => window.msgs.find(m => m.pd === pd && (id === undefined || m.id === id)), [pd, id], { timeout: 60_000 }).then(h => h.jsonValue());
const send = (page, m) => page.evaluate(m => window.send(m), m);
const openHost = async (page, mat = 'seed=3&lite') => {
  await page.goto(`${HOST}?mat=${encodeURIComponent(mat)}`);
  await got(page, 'ready');
  return page.frames().find(f => f.url().includes('throw=1'));
};
// what the dice on the mat show, read apart from the page's own report: d% is a tens and a ones die, a d10's 0 is 10
const shown = frame => frame.evaluate(() => {
  const f = window.__pd.faces, out = [];
  window.__pd.dice.forEach((d, i) => { if (d.part === 'tens') out.push(f[i] + f[i + 1] || 100); else if (d.part !== 'ones') out.push(d.name === 'd10' && f[i] === 0 ? 10 : f[i]); });
  return out;
});
const inRange = (values, sides) => values.forEach((v, i) => { expect(Number.isInteger(v)).toBe(true); expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(sides[i]); });
const allStorage = page => page.evaluate(async () => ({
  local: Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)])),
  session: Object.fromEntries(Object.keys(sessionStorage).sort().map(k => [k, sessionStorage.getItem(k)])),
  db: (await indexedDB.databases()).map(d => d.name).sort(),
}));

test('@quick lays out the dice asked, throws on request, and reports each face once, in order', async ({ app }) => {
  const page = app.page, frame = await openHost(page);
  expect((await msgs(page))[0]).toEqual({ pd: 'ready', v: 1 });
  for (const [id, dice] of [['a', [20, 8, 100, 10, 4]], ['b', [6, 12]], ['c', [20]]]) {
    await send(page, { pd: 'dice', id, dice });
    await expect.poll(() => frame.evaluate(() => window.__pd.state.notation)).toBe(dice.map(s => '1d' + (s === 100 ? '%' : s)).join('+'));
    await send(page, { pd: 'throw', id });
    await send(page, { pd: 'throw', id });   // a second ask throws nothing more
    await got(page, 'thrown', id);
    const { values } = await got(page, 'landed', id);
    inRange(values, dice);
    expect(values).toEqual(await shown(frame));
  }
  await page.waitForTimeout(600);
  const all = await msgs(page);
  for (const id of ['a', 'b', 'c']) expect(all.filter(m => m.id === id).map(m => m.pd)).toEqual(['thrown', 'landed']);
});

test('@quick a flick on the mat throws; a tap, a drag and a key do nothing', async ({ app }) => {
  const page = app.page, frame = await openHost(page);
  await send(page, { pd: 'dice', id: 1, dice: [6, 6] });
  await expect.poll(() => frame.evaluate(() => window.__pd.dice.length)).toBe(2);
  const swipe = async (dx, ms) => { await page.mouse.move(100, 200); await page.mouse.down(); await page.waitForTimeout(ms); await page.mouse.move(100 + dx, 200, { steps: 3 }); await page.mouse.up(); };
  await swipe(0, 30);    // tap
  await swipe(120, 900); // slow drag
  await frame.locator('canvas').press('r'); await frame.locator('canvas').press(' ');
  await page.waitForTimeout(500);
  expect((await msgs(page)).filter(m => m.pd === 'thrown')).toEqual([]);
  await swipe(150, 30);
  await got(page, 'thrown', 1);
  inRange((await got(page, 'landed', 1)).values, [6, 6]);
});

test('@quick refuses what it cannot throw, and hears only the page around it', async ({ app }) => {
  const page = app.page; await openHost(page);
  for (const [id, dice] of [['none', []], ['many', Array(13).fill(6)], ['odd', [7]], ['text', 'd20']]) {
    await send(page, { pd: 'dice', id, dice });
    expect(await got(page, 'no', id)).toMatchObject({ why: 'dice' });
  }
  await send(page, { pd: 'throw', id: 'never' });
  await got(page, 'no', 'never');
  await send(page, { pd: 'dice', id: 'x', dice: [6] });
  // another frame of the same address is not the page around the mat
  await page.evaluate(() => new Promise(r => { const f = document.createElement('iframe'); f.onload = () => {
    f.contentWindow.eval("parent.frames[0].postMessage({pd:'throw',id:'x'},location.origin)"); setTimeout(r, 500); }; f.src = '/tests/helpers/blank.html'; document.body.append(f); }));
  expect((await msgs(page)).filter(m => m.pd === 'thrown')).toEqual([]);
});

test('a leaning die is thrown again by the page before anything is reported', async ({ app }) => {
  const page = app.page, frame = await openHost(page);
  await send(page, { pd: 'dice', id: 1, dice: [6] });
  await send(page, { pd: 'throw', id: 1 });
  await got(page, 'thrown', 1);
  await frame.evaluate(() => {   // hold the die tilted: it comes to rest on no face
    const b = window.__pd.bodies[0]; b.type = 2; b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0);
    b.position.set(0, -.6, 0); b.quaternion.setFromEuler(.5, 0, .35);
  });
  await frame.waitForSelector('#result .relean', { state: 'attached', timeout: 30_000 });
  await expect(frame.locator('#throwtell .say')).toHaveText('A die is leaning: throwing it again');   // PD-484
  expect(await got(page, 'again', 1)).toMatchObject({ n: 1 });
  expect((await msgs(page)).filter(m => m.pd === 'landed')).toEqual([]);
  await frame.evaluate(() => { const b = window.__pd.bodies[0]; b.type = 1; b.updateMassProperties(); });
  const { values } = await got(page, 'landed', 1);
  inRange(values, [6]);
  expect(values).toEqual(await shown(frame));
  await expect(frame.locator('#throwtell .tot')).toHaveText(String(values[0])); await expect(frame.locator('#throwtell .say')).toHaveText('');
});

test('saves nothing, and leaves an open Pretty Dice alone', async ({ app, context }) => {
  // a person with their own look and a filled bag, Pretty Dice open in a tab
  await app.open({ storage: { 'prettydice.v1': { substrate: 'metal', colors: ['#d4af37', '#f5e08a', '#8a6d12'], shape: 'd12', filigree: 'none', autoReroll: false, sound: true } } });
  await app.run(pd => { const j = pd.designToJSON(); pd.bag.designs.push({ id: 'second', name: 'Second', preview_shape: 'd6', design: { ...j, name: 'Second' } }); });
  await app.page.waitForTimeout(3000);   // its own first saves (pictures of the bag)
  await app.run(pd => pd.pause());
  await app.page.evaluate(() => { window.__lag.enabled = false; });   // the open tab's own diagnostics would change its own keys while we look
  await app.page.evaluate(() => { window.__events = []; addEventListener('storage', e => window.__events.push(e.key)); });
  const before = await allStorage(app.page);
  expect(Object.keys(before.local).length).toBeGreaterThan(1);

  const page = await context.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const frame = await openHost(page);
  expect(await frame.evaluate(() => window.__pd.state.substrate)).toBe('metal');   // the person's own look
  await send(page, { pd: 'dice', id: 1, dice: [20, 100] });
  await send(page, { pd: 'throw', id: 1 });
  await got(page, 'landed', 1);
  expect(await frame.evaluate(() => { localStorage.setItem('pd-x', '1'); sessionStorage.setItem('pd-x', '1'); localStorage.clear(); return localStorage.getItem('pd-x'); })).toBe(null);
  await page.close();   // pagehide saves would land here
  expect(await allStorage(app.page)).toEqual(before);
  expect(await app.page.evaluate(() => window.__events)).toEqual([]);
  expect(errors).toEqual([]);
});

test('@quick a browser with no Pretty Dice memory still has none afterwards', async ({ app }) => {
  const page = app.page; await openHost(page);
  await send(page, { pd: 'dice', id: 1, dice: [20] });
  await send(page, { pd: 'throw', id: 1 });
  await got(page, 'landed', 1);
  expect(await allStorage(page)).toEqual({ local: {}, session: {}, db: [] });
});

test('@quick opened by itself it shows the mat, a sentence and a link to Pretty Dice', async ({ app }) => {
  const page = app.page;
  await page.goto('/index.html?throw=1&libs=local&lite');
  await app.ready();
  await expect(page.locator('#throwsay')).toContainText('throws dice for another game');
  await expect(page.locator('#throwsay a')).toHaveAttribute('href', './');
  await expect(page.locator('#stage canvas')).toBeVisible();
  await expect(page.locator('#tools')).toBeHidden();
  await page.locator('#throwsay a').click();
  await app.ready();
  await expect(page.locator('#throwsay')).toHaveCount(0);
  expect(await page.evaluate(() => document.body.classList.contains('throwpage'))).toBe(false);
});

test('the whole of every die is on the mat in a small frame, laid out and landed', async ({ app }) => {
  test.setTimeout(150_000);
  const page = app.page, frame = await openHost(page);
  const view = () => frame.evaluate(() => window.__throwView());
  let id = 0;
  for (const [w, h] of [[390, 330], [320, 300], [440, 360]]) {
    await page.evaluate(([w, h]) => Object.assign(document.getElementById('mat').style, { width: w + 'px', height: h + 'px' }), [w, h]);
    for (const dice of [[20], [20, 20], [8, 6], [6, 6, 6, 6, 6, 6]]) {
      await send(page, { pd: 'dice', id: ++id, dice });
      await expect.poll(view, { timeout: 15_000, message: `${dice} laid in ${w}x${h}` }).toBeLessThanOrEqual(1);
      await send(page, { pd: 'throw', id });
      await got(page, 'landed', id);
      await expect.poll(view, { timeout: 15_000, message: `${dice} landed in ${w}x${h}` }).toBeLessThanOrEqual(1);
    }
  }
});

test('@quick PD-484: what the mat shows by itself: d20s are never added up, other dice are', () => {
  expect(throwSummary([20], [14])).toEqual({ total: '14', sub: '' });
  expect(throwSummary([20, 20], [14, 5])).toEqual({ total: '14 \u00B7 5', sub: '' });
  expect(throwSummary([8, 6], [5, 4])).toEqual({ total: '9', sub: '5 + 4' });
});

test('@quick PD-484: the result stands on the mat, the game can send its own total, and the next dice clear it', async ({ app }) => {
  const page = app.page, frame = await openHost(page), tot = frame.locator('#throwtell .tot'), say = frame.locator('#throwtell .say');
  await send(page, { pd: 'dice', id: 1, dice: [8, 6] });
  await send(page, { pd: 'total', id: 1, total: '99' });   // before the dice have landed it says nothing
  await send(page, { pd: 'throw', id: 1 });
  const { values } = await got(page, 'landed', 1);
  await expect(tot).toHaveText(String(values[0] + values[1])); await expect(say).toHaveText(values.join(' + ')); await expect(frame.locator('#throwtell')).toHaveCSS('opacity', '1');
  await send(page, { pd: 'total', id: 'other', total: '50' });
  await send(page, { pd: 'total', id: 1, total: '<b>17</b>', sub: 'with +3' });
  await expect(tot).toHaveText('<b>17</b>'); await expect(say).toHaveText('with +3');   // text, never markup
  await expect(frame.locator('#throwtell b')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/throw-total.png' });
  await send(page, { pd: 'dice', id: 2, dice: [20] });
  await expect(tot).toHaveText(''); await expect(frame.locator('#throwtell')).toHaveCSS('opacity', '0');
});
