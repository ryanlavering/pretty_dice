// Tray walls (docs/design/oddball-dice-design.md, "Owner pass 5a"): the coin (and, with ?walls=all, any die) settles flat near the tray edge because the true wall only exists above a height and the hard outer boundary sits an apron further out. Dice must never leave the tray.
import { test, expect } from './helpers/app.mjs';

test('@quick engine version is exposed and the wall layout is what the constants say', async ({ app }) => {
  await app.open({ query: 'oddball&shape=custom&notation=1d2', seed: 3 });
  const r = await app.run(pd => { const o = pd.simRoll({ rerolls: 0 }); return { v: pd.engineVersion, w: o.rollWall }; });
  expect(r.v).toMatch(/^e\d+$/);
  expect(r.w.apron).toBeGreaterThan(0);   // all-coin tray: the apron is on
  await app.open({ query: 'oddball&shape=custom&notation=1d6', seed: 3 });
  const s = await app.run(pd => pd.simRoll({ rerolls: 0 }).rollWall);
  expect(s.apron).toBeGreaterThan(0);     // any die: the low apron is on (tray-wide default since e5)
  await app.open({ query: 'oddball&walls=coin&shape=custom&notation=1d6', seed: 3 });
  expect(await app.run(pd => pd.simRoll({ rerolls: 0 }).rollWall.apron), '?walls=coin: another die keeps the old walls').toBe(0);
});

for (const id of ['d2', 'd2~square']) {
  test(`@slow coin ${id}: at most 10% of 300 seeded first settles lean (was 30 to 35% with the old walls; e6 measures 8.3%: no nudges, so a few rim rests that were kicked over before are read as they lie)`, async ({ app }) => {
    await app.open({ query: `oddball&shape=custom&notation=1${id}`, seed: 41 });
    const r = await app.run((pd, n) => { window.__restLog = true; let lean = 0; for (let t = 0; t < n; t++) { const n0 = pd.restLog.length; pd.simRoll({ rerolls: 0 }); const L = pd.restLog.slice(n0).filter(x => x.kick == null)[0]; if (L.flat < .99 || L.margin < -0.004) lean++; } return { lean, n }; }, 300);
    expect(r.lean / r.n, JSON.stringify(r)).toBeLessThan(0.10);
  });
}

// no escape: strong flicks of every shape family, with the walls at their widest setting (?walls=all), stay inside the hard outer boundary
const FAMILIES = ['d2', 'd2~square', 'd4', 'd6', 'd8', 'd12', 'd20', 'd7', 'd13', 'd24', 'd30', 'd48', 'd29', 'd6~long'];
for (const walls of ['coin', 'all']) {
  test(`@slow walls=${walls}: ${FAMILIES.length} shape families, 476 seeded throws and strong flicks never leave the tray`, async ({ app }) => {
    test.setTimeout(540_000);
    const bad = [];
    for (const id of FAMILIES) {
      await app.open({ query: `oddball&walls=${walls}&shape=custom&notation=1${id}`, seed: 51 });
      const r = await app.run((pd, n) => { const out = []; for (let t = 0; t < n; t++) {
        const a = t * 2.399, o = pd.simRoll({ rerolls: 0, flick: t % 2 ? { dx: 900 * Math.cos(a), dy: 900 * Math.sin(a), ms: 40 } : null });
        const A = o.rollWall.apron, hx = o.rollHalf.x + A, hz = o.rollHalf.z + A;
        pd.bodies.forEach((b, i) => { const r = pd.dice[i].r || 1.6; if (Math.abs(b.position.x) > hx + .05 || Math.abs(b.position.z) > hz + .05 || b.position.y < o.tableY - .5 || b.position.y > o.tableY + 6) out.push({ t, p: [b.position.x, b.position.y, b.position.z].map(v => +v.toFixed(2)), hx, hz, r }); }); }
        return out; }, 34);
      bad.push(...r.map(x => ({ id, ...x })));
    }
    expect(bad).toEqual([]);
  });
}

test('@quick a die resting in the apron is thrown from where it lies and passes up through the one-way slab overhead', async ({ app }) => {
  await app.open({ query: 'oddball&shape=custom&notation=1d6', seed: 5 });
  const r = await app.run(pd => { const o = pd.simRoll({ rerolls: 0 }); const b = pd.bodies[0], hx = o.rollHalf.x, A = o.rollWall.apron;
    b.position.x = hx + A * .8; b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0);   // lying out in the apron
    pd.startRoll(true, false, { x: 0, z: -12, sp: 18 });
    const x0 = pd.bodies[0].position.x; let top = 0; for (let k = 0; k < 40; k++) { pd.drift(1); top = Math.max(top, pd.bodies[0].position.y - o.tableY); }
    return { x0, hx, r: pd.dice[0].r || 1, top, vy: pd.bodies[0].velocity.y, clip: pd.bodies[0].clip, mask: pd.bodies[0].collisionFilterMask, x1: pd.bodies[0].position.x }; });
  expect(r.x0).toBeGreaterThan(r.hx);      // stays where it lay, out in the apron
  expect(r.top).toBeGreaterThan(1);        // and rose freely (pinned under the slab it rose about .3)
  expect(r.x1).toBeLessThan(r.hx);         // and carried in through the wall
});

test('@quick a die lying against the tray edge (centre inside, half over the apron) lifts freely when flicked: no ceiling above the skirt', async ({ app }) => {
  await app.open({ query: 'oddball&shape=custom&notation=1d6', seed: 5 });
  const r = await app.run(pd => { const o = pd.simRoll({ rerolls: 0 }); const b = pd.bodies[0];
    b.position.x = o.rollHalf.x - .3 * b.boundingRadius; b.position.z = 0; b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0);
    pd.startRoll(true, false, { x: 0, z: -12, sp: 18 });
    let top = -9; for (let k = 0; k < 60; k++) { pd.drift(1); top = Math.max(top, pd.bodies[0].position.y - o.tableY); } return { top, wallH: o.rollWall.h }; });
  expect(r.top, 'rose well above the slab underside (about 1.5 when it bumped the ceiling)').toBeGreaterThan(r.wallH + 1.5);
});

test('@slow 20d12: dice that settle wide of the default view ease the camera out until every die is on screen', async ({ app }) => {
  test.setTimeout(120_000);
  await app.page.setViewportSize({ width: 1280, height: 720 });
  await app.open({ query: 'oddball&shape=custom&notation=20d12', seed: 7 });
  const out = await app.run(async pd => { const wait = ms => new Promise(r => setTimeout(r, ms)), bad = []; for (let t = 0; t < 4; t++) { pd.simRoll({ rerolls: 0 }); await wait(3200);
    const dock = document.querySelector('#qbar').getBoundingClientRect().top; let n = 0; for (let i = 0; i < pd.bodies.length; i++) { const s = pd.bodyScreen(i); if (s.x < 0 || s.x > innerWidth || s.y < 0 || s.y > dock) n++; } bad.push(n); } return bad; });
  expect(out).toEqual([0, 0, 0, 0]);
});

test('@slow roll camera (owner): no creep while the dice roll, one fit once every die has stopped moving, no auto zoom after a manual camera move', async ({ app }) => {
  test.setTimeout(150_000);
  await app.page.setViewportSize({ width: 1280, height: 720 });
  await app.open({ query: 'oddball&shape=custom&notation=6d6', seed: 7 });
  const out = await app.run(async pd => { const wait = ms => new Promise(r => setTimeout(r, ms)), o = {};
    pd.rollFit = 1.3; pd.startRoll(false, false); const mid = []; for (let t = 0; t < 5; t++) { await wait(100); mid.push(pd.rollFit); } o.mid = mid;   // dice still moving: the fit must not creep toward 1
    await wait(9000); o.after = pd.rollFit;   // settled: the one fit has run (eases in to the tight fit for where the dice landed)
    pd.rollFit = 1.3; pd.startRoll(false, false); pd.camManual = true; await wait(9000); o.manual = pd.rollFit; return o; });
  for (const v of out.mid) expect(v, 'no slow creep while rolling').toBeCloseTo(1.3, 3);
  expect(out.after, 'one fit after the dice stop (in toward the tight fit, never below 1)').toBeLessThan(1.29); expect(out.after).toBeGreaterThanOrEqual(1);
  expect(out.manual, 'a manual camera move switches the auto fit off for this throw').toBeCloseTo(1.3, 3);
});
