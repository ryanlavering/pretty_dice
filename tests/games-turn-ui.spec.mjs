// PD-142.6 UI: Ten Thousand (id farkle) and Pig panels drive the pd-games engine from real dice.
import { test, expect } from './helpers/app.mjs';

test('pig: roll adds to the turn total, bank passes the turn', async ({ shared: app }) => {
  await app.reset(51); await app.run(pd => pd.openGames());
  await app.page.selectOption('#scorepane select >> nth=0', 'pig');
  await app.nav.roll();
  expect(await app.run(pd => pd.state.notation)).toBe('1d6');
  await app.run(pd => pd.simRoll({rerolls:6}));
  const st = await app.run(pd => pd.GAMES.status(pd.game.state));
  expect(st.dice[0]).toBeGreaterThanOrEqual(1);
  if (st.dice[0] === 1) { expect(st.player).toBe(0); expect(st.turnTotal).toBe(0); }   // 1 busts; one player keeps the turn
  else { expect(st.turnTotal).toBe(st.dice[0]); await app.page.click('#qbar button:has-text("Bank")'); expect(await app.run(pd => pd.GAMES.status(pd.game.state).scores[0])).toBe(st.dice[0]); }
  await app.run(pd => pd.endGame());
});

test('farkle: tap dice to set aside, roll the rest, bank', async ({ shared: app }) => {
  await app.reset(52); await app.run(pd => pd.openGames());
  await app.page.selectOption('#scorepane select >> nth=0', 'farkle');
  await app.nav.roll();
  expect(await app.run(pd => pd.state.notation)).toBe('6d6');
  await app.run(pd => pd.simRoll({rerolls:6}));
  const st = await app.run(pd => pd.GAMES.status(pd.game.state));
  if (st.phase === 'score') {
    const sug = await app.run(pd => pd.GAMES.suggest(pd.game.state));
    await app.page.click('#scorepane .sugs button.best');
    const a = await app.run(pd => ({ st: pd.GAMES.status(pd.game.state), held: pd.held }));
    expect(a.st.turnTotal).toBe(sug[0].points);
    expect(a.held).toEqual(sug[0].slots.length === 6 ? [] : sug[0].slots);   // all six scoring = hot dice: the set-aside is cleared for a fresh six-dice roll
  } else expect(st.turnTotal).toBe(0);   // busted
  await app.run(pd => pd.endGame());
});

test('craps: place a pass line bet from the panel, roll, bankroll moves; cash out closes the table', async ({ shared: app }) => {
  await app.reset(53); await app.run(pd => pd.openGames());
  await app.page.selectOption('#scorepane select >> nth=0', 'craps');
  await app.nav.roll();
  expect(await app.run(pd => pd.state.notation)).toBe('2d6');
  await app.page.click('#scorepane button[aria-label="Pass line"]');
  expect(await app.run(pd => pd.GAMES.status(pd.game.state).bankrolls[0])).toBe(495);
  await app.page.click('#scorepane .stk');   // the pass line bet cannot be taken down: the engine's error is shown, bet stays
  expect(await app.run(pd => pd.GAMES.status(pd.game.state).bets.length)).toBe(1);
  await app.run(pd => pd.simRoll({rerolls:6}));
  const st = await app.run(pd => pd.GAMES.status(pd.game.state));
  expect(st.rollsUsed).toBe(1);
  await app.page.click('#qbar button:has-text("Cash out")');
  const end = await app.run(pd => pd.GAMES.status(pd.game.state));
  expect(end.phase).toBe('over'); expect(end.bets.length).toBe(0);
  await app.run(pd => pd.endGame());
});

async function start(app, id, seed) {
  await app.reset(seed); await app.run(pd => pd.openGames());
  await app.page.selectOption('#scorepane select >> nth=0', id);
  await app.nav.roll();
}

test('shut the box: roll, pick tiles from the panel, tiles shut', async ({ shared: app }) => {
  test.skip(true, 'PD-142.41: game parked for 4.0, not offered in the picker');
  await start(app, 'shutbox', 61);
  expect(await app.run(pd => pd.state.notation)).toBe('2d6');
  await app.run(pd => pd.simRoll({ rerolls: 6 }));
  const st = await app.run(pd => pd.GAMES.status(pd.game.state));
  expect(st.phase === 'score' || st.phase === 'over').toBe(true);
  if (st.phase === 'score') {
    const sug = await app.run(pd => pd.GAMES.suggest(pd.game.state));
    await app.page.click('#scorepane .sugs button.best');
    const a = await app.run(pd => pd.GAMES.status(pd.game.state));
    for (const t of sug[0].tiles) expect(a.tiles[t - 1]).toBe(false);
    // the tile buttons mirror the engine
    expect(await app.page.locator('#scorepane .tile.shut').count()).toBe(sug[0].tiles.length);
  }
  await app.run(pd => pd.endGame());
});

test('ship captain and crew: locks show as held, panel shows cargo and bank', async ({ shared: app }) => {
  test.skip(true, 'PD-142.41: game parked for 4.0, not offered in the picker');
  await start(app, 'shipcaptain', 62);
  expect(await app.run(pd => pd.state.notation)).toBe('5d6');
  await app.run(pd => pd.simRoll({ rerolls: 6 }));
  const st = await app.run(pd => ({ s: pd.GAMES.status(pd.game.state), held: pd.held }));
  expect(st.s.rollsUsed).toBe(1);
  expect(st.held).toEqual(st.s.held.map((h, i) => h ? i : -1).filter(i => i >= 0));
  expect(await app.page.locator('#scorepane .gstat small').textContent()).toContain('roll 1 of 3');
  await app.run(pd => pd.endGame());
});

test('bunco: the round target shows and a roll is scored from the dice', async ({ shared: app }) => {
  test.skip(true, 'PD-142.41: game parked for 4.0, not offered in the picker');
  await start(app, 'bunco', 63);
  expect(await app.run(pd => pd.state.notation)).toBe('3d6');
  await app.run(pd => pd.simRoll({ rerolls: 6 }));
  const st = await app.run(pd => pd.GAMES.status(pd.game.state));
  expect(st.dice.length).toBe(3);
  expect(await app.page.locator('#scorepane .gstat').textContent()).toMatch(/Round [12] of 6/);
  await app.run(pd => pd.endGame());
});

test('farkle: banking passes the turn with holds and rings cleared (turn handoff)', async ({ shared: app }) => {
  await app.reset(81);
  let tries = 0, st;
  do {   // find a roll that scores, so there is something to set aside and bank
    await app.run(async (pd, seed) => { if (pd.game) pd.endGame(); await pd.startGame('farkle', ['A', 'B'], { opening: 0, target: 10000 }); pd.reseed(seed); pd.simRoll({ rerolls: 6 }); }, 100 + tries);
    st = await app.run(pd => pd.GAMES.status(pd.game.state));
  } while (st.phase !== 'score' && ++tries < 12);
  expect(st.phase).toBe('score');
  await app.page.click('#scorepane .sugs button.best');
  const mid = await app.run(pd => ({ s: pd.GAMES.status(pd.game.state), held: pd.held }));
  expect(mid.held.length).toBeGreaterThan(0);
  await app.page.click('#qbar button:has-text("Bank")');
  const end = await app.run(pd => ({ s: pd.GAMES.status(pd.game.state), held: pd.held, rings: pd.holdRings }));
  expect(end.s.player).toBe(1); expect(end.s.turnTotal).toBe(0); expect(end.s.held.some(Boolean)).toBe(false);
  expect(end.held).toEqual([]); expect(end.rings).toBe(0);
  await app.run(pd => pd.endGame());
});

test('craps: no betting while the dice are rolling; bets open again once the roll is reported', async ({ shared: app }) => {
  await app.reset(54); await app.run(pd => pd.openGames());
  await app.page.selectOption('#scorepane select >> nth=0', 'craps');
  await app.nav.roll();
  await app.page.click('#scorepane button[aria-label="Pass line"]');
  const field = app.page.locator('#scorepane button[aria-label="Field"]');
  await expect(field).toBeEnabled();
  await app.nav.roll();   // start the roll (dice in the air)
  expect(await app.run(pd => pd.rolling && !pd.settled)).toBe(true);
  await expect(field).toBeDisabled();
  await expect(app.page.locator('#qbar button:has-text("Cash out")')).toBeDisabled();
  expect(await app.run(() => document.querySelectorAll('#scorepane .ctab button:not(:disabled)').length), 'every spot and chip is locked').toBe(0);
  const before = await app.run(pd => pd.GAMES.status(pd.game.state).bets.length);
  await app.run(pd => { pd.simRoll({ rerolls: 6 }); });
  await expect(field).toBeEnabled();
  expect(before).toBe(1);
  await app.run(pd => pd.endGame());
});

test('craps: table spots (hardway, horn), engine roll lock via rollStart, come bet after a point (PD-142.32 UI)', async ({ shared: app }) => {
  await app.reset(56); await app.run(pd => pd.openGames());
  await app.page.selectOption('#scorepane select >> nth=0', 'craps');
  await app.nav.roll();
  const bets = () => app.run(pd => pd.GAMES.status(pd.game.state).bets);
  await app.page.click('#scorepane button[aria-label="H6 (units of 1)"], #scorepane button[aria-label="H6"]');
  expect((await bets()).map(b => [b.kind, b.number, b.amount])).toEqual([['hardway', 6, 5]]);   // off on the come-out, still accepted
  await app.page.click('#scorepane button[aria-label^="Horn"]');
  expect((await bets()).find(b => b.kind === 'horn').amount).toBe(8);   // 5 rounded up to a multiple of 4
  // roll lock comes from the engine too
  await app.nav.roll();
  const mid = await app.run(pd => pd.GAMES.status(pd.game.state));
  expect(mid.rolling).toBe(true); expect(mid.canBet).toBe(false);
  await app.run(pd => pd.simRoll({ rerolls: 6 }));
  const end = await app.run(pd => pd.GAMES.status(pd.game.state));
  expect(end.rolling).toBe(false); expect(end.canBet).toBe(true); expect(end.rollsUsed).toBe(1);
  // the Come group only offers come bets once there is a point
  const come = await app.run(pd => ({ stage: pd.GAMES.status(pd.game.state).stage, rows: pd.GAMES.suggest(pd.game.state).filter(r => r.kind === 'come').map(r => r.available) }));
  expect(come.rows[0]).toBe(come.stage === 'point');
  await app.run(pd => pd.endGame());
});

test('craps table: tap adds a unit, chip stacks show per player, tap takes a unit down, hold takes the bet down (PD-142.33)', async ({ shared: app }) => {
  await app.reset(57); await app.run(pd => pd.openGames());
  await app.page.selectOption('#scorepane select >> nth=0', 'craps');
  await app.nav.roll();
  const bets = () => app.run(pd => pd.GAMES.status(pd.game.state).bets.map(b => [b.kind, b.number, b.amount]));
  const six = '#scorepane button[aria-label^="6 (units"]';
  await app.page.click(six);                                  // place 6: unit 6, table minimum 5 rounds up to 6
  expect(await bets()).toEqual([['place', 6, 6]]);
  await app.page.click(six); await app.page.click(six);       // +6 each tap
  expect(await bets()).toEqual([['place', 6, 18]]);
  await expect(app.page.locator('#scorepane .stk')).toHaveCount(1);
  await expect(app.page.locator('#scorepane .stk .amt')).toHaveText('18');
  await app.page.click('#scorepane .stk');                    // tap: one unit down
  expect(await bets()).toEqual([['place', 6, 12]]);
  await app.page.locator('#scorepane .stk').dispatchEvent('pointerdown'); await app.page.waitForTimeout(650);   // hold: the whole bet
  expect(await bets()).toEqual([]);
  // a chosen chip snaps up to the unit: a 25 chip on place 5 adds 25
  await app.page.click('#scorepane .chipsel:has-text("25")');
  await app.page.click('#scorepane button[aria-label^="5 (units"]');
  expect(await bets()).toEqual([['place', 5, 25]]);
  expect(await app.run(pd => pd.GAMES.status(pd.game.state).bankrolls[0])).toBe(475);
  await app.run(pd => pd.endGame());
});

test('turn animations: a bust or a bank pulses the status line once (PD-142 animations)', async ({ shared: app }) => {
  await app.reset(58); await app.run(pd => pd.openGames());
  await app.page.selectOption('#scorepane select >> nth=0', 'pig');
  await app.nav.roll();
  await app.run(pd => pd.simRoll({ rerolls: 6 }));
  const st = await app.run(pd => pd.GAMES.status(pd.game.state));
  if (st.canBank && st.turnTotal > 0) {
    await app.page.click('#qbar button:has-text("Bank")');
    await expect(app.page.locator('#scorepane .gstat.fx-bank')).toHaveCount(1);
  } else {
    await expect(app.page.locator('#scorepane .gstat.fx-bust')).toHaveCount(1);          // a rolled 1 busts the turn
  }
  await app.run(pd => pd.endGame());
});

test('games scope (PD-142.41): the picker offers the kept games only (the five 4.0 games plus the Story Dice and Dreidel prototypes); a saved game of a parked game is not offered', async ({ shared: app }) => {
  await app.reset(64); await app.run(pd => { if (pd.game) pd.endGame(); });
  await app.page.evaluate(() => localStorage.setItem('prettydice.games.game', JSON.stringify({ id: 'bunco', state: { players: ['A'], options: {} } })));
  await app.run(pd => pd.openGames());
  const opts = app.page.locator('#scorepane select >> nth=0').locator('option');
  expect(await opts.evaluateAll(os => os.map(o => o.value))).toEqual(['yahtzee', 'farkle', 'pig', 'craps', 'liarsdice', 'story', 'dreidel']);
  const reg = await app.page.evaluate(() => Object.fromEntries(window.__pd.GAMES.listGames().map(g => [g.id, g.name])));
  expect(await opts.allTextContents(), 'names come from the engine registry').toEqual(['yahtzee', 'farkle', 'pig', 'craps', 'liarsdice', 'story', 'dreidel'].map(id => reg[id]));
  await expect(app.page.locator('#scorepane button', { hasText: /^Resume/ })).toHaveCount(0);
  await app.page.evaluate(() => localStorage.removeItem('prettydice.games.game'));
});

test('craps: the roll effect is called out in the big result area (PD-142.33.2)', async ({ shared: app }) => {
  const c = (ev, prev) => app.run((pd, a) => pd.crapsCallout(a[0], a[1]), [ev, prev]);
  const R = t => ({ type: 'rolled', total: t });
  expect(await c([R(7)], null)).toBe('7 · Natural');
  expect(await c([R(12)], null)).toBe('12 · Craps!');
  expect(await c([R(6), { type: 'point', number: 6 }], null)).toBe('6 · Point is 6');
  expect(await c([R(7), { type: 'sevenOut' }], 6)).toBe('7 · Seven out');
  expect(await c([R(6), { type: 'pointMade', number: 6 }], 6)).toBe('6 · Point made');
  expect(await c([R(9), { type: 'payout', kind: 'field', result: 'win' }], 6)).toBe('9 · Field wins');
  expect(await c([R(8)], 6)).toBe('8');
});

test('craps: dragging a chip up picks how many it adds per tap (PD-142.33.1)', async ({ shared: app }) => {
  await app.reset(59); await app.run(pd => { pd.endGame(); pd.openGames(); });
  await app.page.selectOption('#scorepane select >> nth=0', 'craps'); await app.nav.roll();
  const chip = app.page.locator('#scorepane .chipsel', { hasText: /^Unit/ }), b = await chip.boundingBox();
  await app.page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await app.page.mouse.down();
  await app.page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 40, { steps: 5 }); await app.page.mouse.up();
  await expect(app.page.locator('#scorepane .chipsel.on')).toContainText('×');
  const n = await app.run(pd => +/×(\d+)/.exec(document.querySelector('#scorepane .chipsel.on').textContent)[1]);
  expect(n).toBeGreaterThan(1);
  await app.page.click('#scorepane button[aria-label^="Pass line"]');
  const amt = await app.run(pd => pd.game.state.bets[0].amount), min = await app.run(pd => pd.game.state.options.minBet);
  expect(amt).toBe(min * n);
  await app.run(pd => pd.endGame());
});
