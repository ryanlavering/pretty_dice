// Dreidel prototype (docs/design/dreidel-spike.md): the d4~dreidel shape, the spun launch and its settle rules, and the game wired to the Games menu.
// State-only specs on the shared page (physics tier), plus the game UI. Asserts invariants, not trajectories.
import { test, expect } from './helpers/app.mjs';

const SEEDS = Array.from({ length: 30 }, (_, i) => 100 + i);

test('dreidel: 30 seeded spins all settle on a side with value 1..4, none leaning', async ({ shared: app }) => {
  await app.reset(7);
  await app.run(async pd => { pd.state.shape = 'd4~dreidel'; await pd.buildDice(); });
  const res = await app.run(async (pd, seeds) => {
    const out = [];
    for (const s of seeds) { pd.reseed(s); const r = pd.simRoll(); out.push({ s, settled: r.settled, simT: r.simT, leans: r.leans, label: r.dice[0].label, flat: r.dice[0].flat, main: r.main, name: r.dice[0].name }); }
    return out;
  }, SEEDS);
  const counts = new Map(); let leaning = 0;
  for (const r of res) {
    expect(r.name, `seed ${r.s}`).toBe('d4~dreidel');
    expect(r.settled, `seed ${r.s}: settled`).toBe(true);
    expect(r.simT, `seed ${r.s}: sim time under the cap`).toBeLessThan(21);
    if (r.leans) { leaning++; continue; }   // a fast spin can end inverted on the block's top face (a tippe-top flip): flagged as a lean, never hidden
    expect([1, 2, 3, 4], `seed ${r.s}: value`).toContain(r.label);
    expect(r.flat, `seed ${r.s}: lying on a side`).toBeGreaterThan(0.95);
    expect(r.main, `seed ${r.s}: result shows the letter`).toMatch(/^[נגהש] (nun|gimel|hey|shin)$/);
    counts.set(r.label, (counts.get(r.label) || 0) + 1);
  }
  expect(leaning, 'at most two of thirty end leaning').toBeLessThanOrEqual(2);
  expect(counts.size, 'more than one face comes up').toBeGreaterThan(1);
});

test('dreidel: a spin is reproducible with the same seed, and a rest on a void face counts as a lean', async ({ shared: app }) => {
  await app.reset(7);
  await app.run(async pd => { pd.state.shape = 'd4~dreidel'; await pd.buildDice(); });
  const spin = s => app.run((pd, seed) => { pd.reseed(seed); const r = pd.simRoll(); return { label: r.dice[0].label, t: r.simT, pos: r.dice[0].pos.map(v => +v.toFixed(5)) }; }, s);
  const a = await spin(321), b = await spin(321), c = await spin(322);
  expect(b).toEqual(a);
  expect(c.t === a.t && c.pos[0] === a.pos[0], 'another seed gives another spin').toBe(false);
  // resting on a void face (here inverted on the solid stem end, the block top held off the mat) is not a result: it is flagged as leaning like any cocked die
  const lean = await app.run(pd => { pd.reseed(5); pd.startRoll(); const d = pd.dice[0], fi = d.faces.findIndex(f => f.n.z > 0.99); pd.poseDown(0, fi); pd.bodies[0].position.y = pd.TABLE_Y + 0.9; pd.step(1200); return { settled: pd.settled, leans: pd.leans.filter(Boolean).length, fi, label: d.labs[fi] }; });
  expect(lean.fi).toBeGreaterThanOrEqual(0); expect(lean.label).toBeNull();
  expect(lean.settled).toBe(true);
  expect(lean.leans, 'a rest on the top (void) face leans').toBe(1);
});

test('dreidel: the spin is not damped or put to sleep while it stands (still up after 3.5 s with a strong spin), and the knobs persist', async ({ shared: app }) => {
  await app.reset(7);
  const r = await app.run(async pd => {
    pd.state.shape = 'd4~dreidel'; await pd.buildDice();
    const D = pd.debugCtl.DRD; Object.assign(D, { omegaMin: 105, omegaMax: 105, tiltMin: 0.04, tiltMax: 0.04, tip: 0.0005 }); globalThis.__DREIDEL = { tip: D.tip }; await pd.buildDice();
    pd.reseed(11); pd.startRoll(); const b = pd.bodies[0]; let angAt4 = 0, standingAt4 = false;
    while (pd.rollT < 4.05 && !pd.settled) { pd.step(1); }
    const q = b.quaternion; angAt4 = b.angularVelocity.length(); standingAt4 = Math.abs(2 * (q.y * q.z - q.w * q.x)) > 0.5;
    const out = { angAt4, standingAt4, settledAt4: pd.settled, damp: b.angularDamping, asleep: b.sleepState };
    Object.assign(D, pd.debugCtl.DRD_DEF); globalThis.__DREIDEL = { tip: D.tip }; await pd.buildDice();
    return out;
  });
  expect(r.settledAt4).toBe(false);
  expect(r.standingAt4, 'still standing after 4 s').toBe(true);
  expect(r.angAt4, 'spin not killed').toBeGreaterThan(20);
  expect(r.damp, 'angular damping stays at the spin value (not the late .5)').toBeLessThan(0.2);
  expect(r.asleep).toBe(0);
});

test('dreidel game: starts from the Games menu, a spin advances the turn and the status line names the letter', async ({ shared: app }) => {
  await app.reset(51); await app.run(pd => pd.openGames());
  await app.page.selectOption('#scorepane select >> nth=0', 'dreidel');
  await app.page.locator('#scorepane .startbtn').click();
  expect(await app.run(pd => pd.state.notation)).toBe('1d4~dreidel');
  expect(await app.run(pd => pd.dice[0].dreidel)).toBe(true);
  const before = await app.run(pd => ({ st: pd.GAMES.status(pd.game.state), btn: document.getElementById('rollbtn').textContent }));
  expect(before.btn).toBe('Spin');
  expect(before.st.player).toBe(0);
  const potBefore = before.st.pot, geltBefore = before.st.gelt.slice();
  await app.run(pd => { pd.reseed(61); pd.simRoll(); });
  const after = await app.run(pd => ({ st: pd.GAMES.status(pd.game.state), panel: document.getElementById('scorepane').textContent, strip: document.getElementById('gamepanel').textContent }));
  expect(after.st.spins).toBe(1);
  expect(after.st.face).toMatch(/^(nun|gimel|hey|shin)$/);
  if (!after.st.out.some(Boolean) && !/game over/i.test(after.panel)) expect(after.st.player, 'the turn passed').toBe(1);
  expect(after.panel).toMatch(/Pot \d+/);
  expect(after.panel).toMatch(/Gelt/);
  expect(after.panel).toMatch(new RegExp(after.st.face));
  expect(potBefore + geltBefore.reduce((a, b) => a + b, 0), 'gelt is conserved').toBe(after.st.pot + after.st.gelt.reduce((a, b) => a + b, 0));
  await app.run(pd => pd.endGame());
});

test('dreidel: tossed up spinning about its own axis (within 15 degrees of vertical), the spin only ever slows, and the round-bottom variant settles', async ({ shared: app }) => {
  await app.reset(7);
  await app.run(async pd => { pd.state.shape = 'd4~dreidel'; await pd.buildDice(); });
  const tr = await app.run((pd, seeds) => seeds.map(s => {
    pd.reseed(s); pd.startRoll(); const b = pd.bodies[0], v0 = b.velocity.y, up0 = Math.acos(Math.min(1, 2 * (b.quaternion.y * b.quaternion.z - b.quaternion.w * b.quaternion.x)));
    let prev = Infinity, rises = 0, t = 0;
    while (!pd.settled && t < 600) { pd.step(6); t++; const q = b.quaternion, w = b.angularVelocity, ay = 2 * (q.y * q.z - q.w * q.x); if (ay < 0.9) break; const ws = Math.abs(w.x * 2 * (q.x * q.z + q.w * q.y) + w.y * ay + w.z * (1 - 2 * (q.x * q.x + q.y * q.y))); if (ws > prev + 0.5) rises++; prev = ws; }
    return { v0, tilt: up0, rises };
  }), [1001, 1002, 1003, 1004, 1005]);
  for (const r of tr) { expect(r.v0, 'thrown upward').toBeGreaterThan(5); expect(r.tilt, 'axis within 15 degrees at the toss').toBeLessThan(0.27); expect(r.rises, 'spin about the axis never speeds up').toBe(0); }
  await app.run(async pd => { pd.state.shape = 'd4~dreidelround'; await pd.buildDice(); });
  const rr = await app.run((pd, seeds) => seeds.map(s => { pd.reseed(s); const r = pd.simRoll(); return { settled: r.settled, t: r.simT, name: r.dice[0].name }; }), [11, 12, 13, 14, 15, 16]);
  for (const r of rr) { expect(r.name).toBe('d4~dreidelround'); expect(r.settled).toBe(true); expect(r.t).toBeLessThan(21); }
});

test('dreidel: the letters have a plain and a fancy Hebrew face, chosen by the die font', async ({ shared: app }) => {
  const ok = await app.run(async () => { await document.fonts.load('400 40px PDHebrewFancy', 'נ'); await document.fonts.load('700 40px PDHebrew', 'נ'); return document.fonts.check('40px PDHebrewFancy', 'נ') && document.fonts.check('700 40px PDHebrew', 'נ'); });
  expect(ok).toBe(true);
});

test('dreidel: a re-roll of a leaning dreidel is a spun toss, not a drop from above', async ({ shared: app }) => {
  await app.reset(7);
  await app.run(async pd => { pd.state.shape = 'd4~dreidel'; await pd.buildDice(); });
  const r = await app.run(pd => { pd.reseed(5); pd.startRoll(); const d = pd.dice[0], fi = d.faces.findIndex(f => f.n.z > 0.99); pd.poseDown(0, fi); pd.bodies[0].position.y = pd.TABLE_Y + 0.9; pd.step(1200);
    const lean = pd.leans.filter(Boolean).length; pd.rerollLeans(); const b = pd.bodies[0], w = b.angularVelocity; return { lean, vy: b.velocity.y, h: b.position.y - pd.TABLE_Y, spin: Math.hypot(w.x, w.y, w.z), drd: !!b.drd }; });
  expect(r.lean).toBe(1); expect(r.drd).toBe(true);
  expect(r.vy, 'thrown up').toBeGreaterThan(5); expect(r.h, 'starts near the mat, not high above it').toBeLessThan(2.5); expect(r.spin, 'already spinning').toBeGreaterThan(5);
});

test('dreidel game with a computer player: the bot spins on its own turn', async ({ shared: app }) => {
  await app.reset(52, { plain: true }); await app.run(pd => { if (pd.game) pd.endGame(); pd.openGames(); });
  await app.page.selectOption('#scorepane select >> nth=0', 'dreidel'); await app.page.selectOption('#scorepane select >> nth=1', '2');
  await app.page.check('#scorepane input[aria-label="Seat 2 is a computer player"]');
  await app.page.locator('#scorepane .startbtn').click();
  expect(await app.run(pd => pd.GAMES.status(pd.game.state).bots)).toEqual([1]);
  await app.run(pd => { pd.reseed(61); pd.simRoll(); });
  const st = await app.run(pd => pd.GAMES.status(pd.game.state));
  if (st.player === 1 && st.phase !== 'over') {
    await expect.poll(() => app.run(pd => pd.rolling && !pd.settled), { timeout: 15000 }).toBe(true);   // the bot started its own spin
  }
  await app.run(pd => pd.endGame());
});

test('dreidel: the stem is solid, so the spindle never sits through the mat', async ({ shared: app }) => {
  await app.reset(7);
  await app.run(async pd => { pd.state.shape = 'd4~dreidel'; await pd.buildDice(); });
  const r = await app.run(pd => { pd.reseed(5); pd.startRoll(); const d = pd.dice[0], b = pd.bodies[0], fi = d.faces.findIndex(f => f.n.z > 0.99); pd.poseDown(0, fi); b.position.y = pd.TABLE_Y + 0.5; pd.step(600);
    const q = b.quaternion, up = 2 * (q.y * q.z - q.w * q.x), sb = d.stemBox; return { n: b.shapes.length, stemEndY: b.position.y - pd.TABLE_Y - sb.z1 * Math.abs(1 - 2 * (q.x * q.x + q.y * q.y)) + 0 * up, h: b.position.y - pd.TABLE_Y, up }; });
  expect(r.n, 'hull plus stem').toBe(2);
  if (r.up < -0.9) expect(r.h, 'inverted: held up by the stem end, block top clear of the mat').toBeGreaterThan(0.9);
});

test('dreidel game: big result card in the score area, chips clear of the strip, bot waits 2 s before spinning', async ({ shared: app }) => {
  await app.reset(53, { plain: true }); await app.run(pd => { if (pd.game) pd.endGame(); pd.openGames(); });
  await app.page.selectOption('#scorepane select >> nth=0', 'dreidel'); await app.page.selectOption('#scorepane select >> nth=1', '2');
  await app.page.check('#scorepane input[aria-label="Seat 2 is a computer player"]');
  await app.page.locator('#scorepane .startbtn').click();
  await app.run(pd => { pd.reseed(61); pd.simRoll(); });
  const card = await app.run(() => { const c = document.querySelector('#scorepane .drd-last'); return c && { glyph: c.querySelector('.drd-glyph').textContent, size: parseFloat(getComputedStyle(c.querySelector('.drd-glyph')).fontSize), what: c.textContent }; });
  expect(card, 'result card shown').toBeTruthy(); expect(card.glyph).toMatch(/^[נגהש]$/); expect(card.size).toBeGreaterThan(40);
  const t0 = Date.now();
  expect(await app.run(pd => pd.settledNow), 'still showing the finished spin').toBe(true);
  await app.page.waitForTimeout(1300);
  expect(await app.run(pd => pd.settledNow), 'bot has not spun yet after 1.3 s').toBe(true);
  await expect.poll(() => app.run(pd => !pd.settledNow), { timeout: 8000 }).toBe(true);
  expect(Date.now() - t0, 'bot waited about 2 s').toBeGreaterThan(1800);
  const chip = await app.run(() => { const R = document.getElementById('result'), b = document.createElement('button'); b.className = 'relean'; R.append(b); const r = b.getBoundingClientRect(), s = document.getElementById('gamepanel').getBoundingClientRect(), strip = document.getElementById('gamepanel').classList.contains('strip'); b.remove(); return { chipTop: r.y, stripBottom: s.y + s.height, strip, w: innerWidth }; });
  if (chip.strip && chip.w > 760) expect(chip.chipTop, 'chip below the game strip').toBeGreaterThanOrEqual(chip.stripBottom);
  await app.run(pd => pd.endGame());
});
