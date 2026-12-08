// Dreidel engine (spike): pure node tests with fixed spins. 1 nun, 2 gimel, 3 hey, 4 shin.
import { test, expect } from '@playwright/test';
import { newGame, status, rollSpec, act, result } from '../games/index.js';

const ok = (s, a) => { const r = act(s, a); expect(r.error, JSON.stringify(a)).toBeUndefined(); return r; };
const spin = (s, v) => ok(s, { type: 'roll', values: [v] });
const game = (opts = {}, players = ['A', 'B', 'C']) => newGame('dreidel', { players, options: opts });

test('Dreidel start: everyone antes one into the pot @quick', () => {
  const s = game();
  expect(status(s)).toMatchObject({ pot: 3, gelt: [9, 9, 9], player: 0, canRoll: true });
  expect(rollSpec(s)).toEqual({ slots: [0], sides: [4] });
});

test('Dreidel faces: nun nothing, shin pays one, gimel takes the pot, hey takes half rounded up @quick', () => {
  let s = game({ gelt: 10 });                         // pot 3, gelt 9 each
  s = spin(s, 1).state;                               // A nun: nothing
  expect(status(s)).toMatchObject({ pot: 3, gelt: [9, 9, 9], player: 1 });
  s = spin(s, 4).state;                               // B shin: puts one in
  expect(status(s)).toMatchObject({ pot: 4, gelt: [9, 8, 9], player: 2 });
  s = spin(s, 3).state;                               // C hey: half of 4 = 2
  expect(status(s)).toMatchObject({ pot: 2, gelt: [9, 8, 11], player: 0 });
  const g = spin(s, 2);                               // A gimel: whole pot 2, pot 0 so everyone antes again
  expect(g.events.map(e => e.type)).toEqual(['spun', 'took', 'ante', 'turn']);
  expect(status(g.state)).toMatchObject({ pot: 3, gelt: [10, 7, 10], player: 1 });
});

test('Dreidel hey with an odd pot: up takes the bigger half, down the smaller @quick', () => {
  let s = game({ half: 'up' }, ['A', 'B']);           // pot 2
  s = spin(s, 4).state; s = spin(s, 3).state;         // pot 3, B hey takes ceil(1.5) = 2, pot 1 so everyone antes again: pot 3
  expect(status(s)).toMatchObject({ pot: 3, gelt: [7, 10] });
  let d = game({ half: 'down' }, ['A', 'B']);
  d = spin(d, 4).state; d = spin(d, 3).state;          // floor(1.5) = 1, pot 2
  expect(status(d)).toMatchObject({ pot: 2, gelt: [8, 10] });
});

test('Dreidel: a player who cannot ante is out, the last player standing wins @quick', () => {
  let s = game({ gelt: 4 }, ['A', 'B']);              // pot 2, gelt 3 each
  const bad = act(s, { type: 'roll', values: [5] }); expect(bad.error).toBeTruthy();
  // A keeps taking the pot with gimel while B keeps losing gelt on re-antes
  let guard = 0; while (!status(s).phase.includes('over') && guard++ < 40) s = spin(s, status(s).player === 0 ? 2 : 1).state;
  const st = status(s);
  expect(st.phase).toBe('over'); expect(st.out).toEqual([false, true]);
  expect(result(s).winners).toEqual([0]);
});

test('Dreidel spin limit ends the game; the most gelt wins @quick', () => {
  let s = game({ limit: 2 }, ['A', 'B']);
  s = spin(s, 2).state; s = spin(s, 1).state;
  expect(status(s).phase).toBe('over'); expect(result(s).winners).toEqual([0]);
  expect(act(s, { type: 'roll', values: [1] }).error).toBeTruthy();
});

test('Dreidel: a long seeded game always ends with gelt conserved @quick', () => {
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let g = 0; g < 50; g++) {
    let s = game({ gelt: 6 }, ['A', 'B', 'C', 'D']), n = 0; const total = 6 * 4;
    while (status(s).phase !== 'over' && n++ < 5000) { s = spin(s, 1 + Math.floor(rnd() * 4)).state; const st = status(s); expect(st.gelt.reduce((a, b) => a + b, 0) + st.pot).toBe(total); }
    expect(status(s).phase).toBe('over');
  }
});
