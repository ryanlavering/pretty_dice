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
  const counts = new Map();
  for (const r of res) {
    expect(r.name, `seed ${r.s}`).toBe('d4~dreidel');
    expect(r.settled, `seed ${r.s}: settled`).toBe(true);
    expect(r.simT, `seed ${r.s}: sim time under the cap`).toBeLessThan(21);
    expect(r.leans, `seed ${r.s}: not leaning`).toBe(0);
    expect([1, 2, 3, 4], `seed ${r.s}: value`).toContain(r.label);
    expect(r.flat, `seed ${r.s}: lying on a side`).toBeGreaterThan(0.95);
    expect(r.main, `seed ${r.s}: result shows the letter`).toMatch(/^[נגהש] (nun|gimel|hey|shin)$/);
    counts.set(r.label, (counts.get(r.label) || 0) + 1);
  }
  expect(counts.size, 'more than one face comes up').toBeGreaterThan(1);
});

test('dreidel: a spin is reproducible with the same seed, and a rest on a void face counts as a lean', async ({ shared: app }) => {
  await app.reset(7);
  await app.run(async pd => { pd.state.shape = 'd4~dreidel'; await pd.buildDice(); });
  const spin = s => app.run((pd, seed) => { pd.reseed(seed); const r = pd.simRoll(); return { label: r.dice[0].label, t: r.simT, pos: r.dice[0].pos.map(v => +v.toFixed(5)) }; }, s);
  const a = await spin(321), b = await spin(321), c = await spin(322);
  expect(b).toEqual(a);
  expect(c.t === a.t && c.pos[0] === a.pos[0], 'another seed gives another spin').toBe(false);
  // resting on a void face (here the block's top face, stem end down) is not a result: it is flagged as leaning like any cocked die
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
