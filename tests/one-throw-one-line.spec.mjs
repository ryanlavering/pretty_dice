// PD-481: a leaning die that settles flat makes the app read the dice again; the same outcome must not be logged twice.
import { test, expect } from './helpers/app.mjs';
test('@quick the same dice read twice are one log line; a new throw is another', async ({ shared: app }) => {
  await app.reset(4);
  const r = await app.run(pd => { pd.state.notation = '2d6'; pd.state.shape = 'custom'; pd.buildDice(); pd.simRoll();
    const n0 = pd.bag.log.length; pd.finishRoll(); const n1 = pd.bag.log.length; pd.simRoll(); return { n0, again: n1 - n0, next: pd.bag.log.length - n1, log: pd.bag.log.map(e => [e.notation, e.total, e.detail]) }; });
  expect(r.n0, JSON.stringify(r.log)).toBeGreaterThan(0); expect(r.again, JSON.stringify(r.log)).toBe(0); expect(r.next).toBeGreaterThan(0);
});
