// Dreidel (spike, docs/design/dreidel-spike.md). The traditional gelt game: one four-sided spinner, a shared pot.
// Faces (the spinner's order): 1 nun (nothing), 2 gimel (take the whole pot), 3 hey (take half), 4 shin (put one in). Everyone antes at the start;
// when the pot is down to 0 or 1 everyone antes again; a player with no gelt left to ante is out; the last player standing wins
// (or, with a spin limit, the one holding the most gelt). The engine never spins: the app spins the 3D dreidel and reports 1..4.
import { rank } from './util.js';

export const FACES = ['nun', 'gimel', 'hey', 'shin'];   // value - 1 indexes this; the Hebrew letters live in the glyph table (PD-249)

export const info = { id: 'dreidel', name: 'Dreidel', minPlayers: 2, maxPlayers: 8, dice: { count: 1, sides: 4 },
  options: [
    { id: 'gelt', label: 'Starting gelt each', type: 'int', min: 4, max: 30, default: 10 },
    { id: 'ante', label: 'Ante', type: 'int', min: 1, max: 3, default: 1 },
    { id: 'half', label: 'Hey with an odd pot', type: 'choice', choices: [{ id: 'up', label: 'Take the bigger half' }, { id: 'down', label: 'Take the smaller half' }], default: 'up' },
    { id: 'limit', label: 'Spin limit (0 = play until one player has everything)', type: 'int', min: 0, max: 200, default: 0 },
  ] };

const live = s => s.gelt.map((g, i) => (s.out[i] ? -1 : i)).filter(i => i >= 0);

export const engine = {
  init: s => {
    const st = { ...s, over: false, gelt: s.players.map(() => s.options.gelt), out: s.players.map(() => false), pot: 0, spins: 0, turn: { player: 0, last: null } };
    anteAll(st, []); return st;
  },
  status(s) {
    const t = s.turn;
    return { phase: s.over ? 'over' : 'roll', player: t.player, round: 0, rounds: s.options.limit || null, rollsUsed: 0, rollsLeft: null, canRoll: !s.over, canHold: false, canScore: false,
      held: [false], dice: t.last ? [t.last] : null, pot: s.pot, gelt: s.gelt.slice(), out: s.out.slice(), spins: s.spins, face: t.last ? FACES[t.last - 1] : null,
      message: s.over ? 'Game over' : `${s.players[t.player]}: spin (pot ${s.pot})` };
  },
  rollSpec: s => s.over ? { slots: [], sides: [] } : { slots: [0], sides: [4] },
  act(s, a, ev) {
    if (s.over) return 'The game is over';
    if (a.type !== 'roll') return 'Unknown action ' + a.type;
    if (!Array.isArray(a.values) || a.values.length !== 1 || !Number.isInteger(a.values[0]) || a.values[0] < 1 || a.values[0] > 4) return 'Expected one value from 1 to 4';
    const p = s.turn.player, v = a.values[0], face = FACES[v - 1];
    s.spins++; ev.push({ type: 'spun', player: p, face, dice: [v] });
    if (face === 'gimel') { const got = s.pot; s.gelt[p] += got; s.pot = 0; ev.push({ type: 'took', player: p, gelt: got }); }
    else if (face === 'hey') { const got = s.options.half === 'up' ? Math.ceil(s.pot / 2) : Math.floor(s.pot / 2); s.gelt[p] += got; s.pot -= got; ev.push({ type: 'took', player: p, gelt: got, half: true }); }
    else if (face === 'shin') {
      if (s.gelt[p] <= 0) { s.out[p] = true; ev.push({ type: 'out', player: p }); }
      else { s.gelt[p]--; s.pot++; ev.push({ type: 'paid', player: p, gelt: 1 }); }
    }
    if (s.pot <= 1) anteAll(s, ev);
    if (!settle(s, ev)) { nextPlayer(s, ev, v); }
  },
  suggest: () => [],
  scorecard: (s, p) => ({ sections: [], total: s.gelt[p], pot: s.pot, out: s.out[p] }),
  result: s => s.over ? rank(s.players, s.gelt) : null,
};

/** Everyone still in puts the ante into the pot; a player who cannot pay is out. */
function anteAll(s, ev) {
  for (const i of live(s)) {
    if (s.gelt[i] < s.options.ante) { s.out[i] = true; ev.push({ type: 'out', player: i }); continue; }
    s.gelt[i] -= s.options.ante; s.pot += s.options.ante;
  }
  ev.push({ type: 'ante', pot: s.pot });
}

/** End of game: one player left, or the spin limit. */
function settle(s, ev) {
  const left = live(s);
  if (left.length <= 1 || (s.options.limit && s.spins >= s.options.limit)) { s.over = true; ev.push({ type: 'gameOver' }); return true; }
  return false;
}

function nextPlayer(s, ev, last) {
  let np = s.turn.player; do { np = (np + 1) % s.players.length; } while (s.out[np]);
  s.turn = { player: np, last }; ev.push({ type: 'turn', player: np });
}
