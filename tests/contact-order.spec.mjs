// Engine contact-order fix (docs/design/oddball-dice-design.md, "Engine contact-order fix"): cannon's Gauss-Seidel contact solver is order dependent, so the app sweeps symmetrically,
// permutes every collider per roll and shuffles the equation order per step (src/contact-order.js). Unit tests for the three pieces plus a cheap fairness sweep of the coin and the d6.
import { test, expect } from './helpers/app.mjs';

test('@quick solver sweep alternates direction every iteration and flips its start every step', async ({ app }) => {
  await app.open({ query: 'oddball' });
  const r = await app.run(async () => {
    const C = await import('/src/contact-order.js'), K = await import('cannon-es');
    const idx = [0, 1, 2, 3].map(sweep => [0, 1, 2, 3, 4].map(j => C.sweepIndex(sweep, 0, j, 5)));
    const w = new K.World({ gravity: new K.Vec3(0, -10, 0) }); w.solver = new C.SymGSSolver(); w.solver.sweeps = [];
    const mk = x => { const b = new K.Body({ mass: 1, shape: new K.Box(new K.Vec3(.5, .5, .5)), position: new K.Vec3(x, .49, 0) }); w.addBody(b); };
    mk(0); mk(2); const g = new K.Body({ mass: 0, shape: new K.Plane() }); g.quaternion.setFromEuler(-Math.PI / 2, 0, 0); w.addBody(g);
    w.step(1 / 60); const first = w.solver.sweeps.splice(0); w.step(1 / 60); const second = w.solver.sweeps.splice(0);
    return { idx, first, second, iters: w.solver.iterations };
  });
  expect(r.idx).toEqual([[0, 1, 2, 3, 4], [4, 3, 2, 1, 0], [0, 1, 2, 3, 4], [4, 3, 2, 1, 0]]);
  expect(r.first.length, 'one entry per iteration').toBeGreaterThan(1);
  expect(r.first.every((d, i) => i === 0 || d !== r.first[i - 1]), 'direction alternates within a step').toBe(true);
  expect(r.second[0], 'the next step starts the other way').not.toBe(r.first[0]);
});

test('@quick collider permutation: same solid, deterministic per roll, different between rolls', async ({ app }) => {
  await app.open({ query: 'oddball' });
  const r = await app.run(async pd => {
    const C = await import('/src/contact-order.js'), U = await import('/src/util.js');
    const verts = Array.from({ length: 8 }, (_, i) => ({ x: i & 1, y: (i >> 1) & 1, z: (i >> 2) & 1 }));
    const faces = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]];
    const key = (vs, fs) => fs.map(f => f.map(i => `${vs[i].x}${vs[i].y}${vs[i].z}`)).map(f => { const m = f.indexOf([...f].sort()[0]); return [...f.slice(m), ...f.slice(0, m)].join('-'); }).sort().join('|');
    const a = C.permuteCollider(verts, faces, C.rollOrderRng(7, 3, U.mulberry32)), b = C.permuteCollider(verts, faces, C.rollOrderRng(7, 3, U.mulberry32)), c = C.permuteCollider(verts, faces, C.rollOrderRng(7, 4, U.mulberry32));
    const p = C.permutation(50, U.mulberry32(1));
    return { same: key(a.vertices, a.faces) === key(verts, faces), again: JSON.stringify(a) === JSON.stringify(b), differs: JSON.stringify(a) !== JSON.stringify(c), perm: [...p].sort((x, y) => x - y).every((v, i) => v === i), moved: p.some((v, i) => v !== i) };
  });
  expect(r).toEqual({ same: true, again: true, differs: true, perm: true, moved: true });
});

// Cheap fairness sweeps (a few hundred seeded throws): only catches a gross bias such as the coin's old 54/46, the long harness runs are tools/oddball/engine-bias.mjs
for (const [id, throws, limit] of [['d2', 600, 10.83], ['d6', 600, 20.52]]) {
  test(`@slow ${id}: ${throws} seeded throws are uniform (chi2 < ${limit})`, async ({ app }) => {
    await app.open({ query: `oddball&shape=custom&notation=1${id}`, seed: 23 });
    const N = +id.slice(1), counts = await app.run((pd, n) => { const c = {}; for (let t = 0; t < n; t++) { pd.simRoll({ rerolls: 0 }); let g = 0; for (; g < 6 && pd.leans.some(Boolean); g++) { pd.rerollLeansNow(); pd.settleRoll(); } for (const l of pd.faces) c[l] = (c[l] || 0) + 1; } return c; }, throws);
    const e = throws / N; let chi = 0; for (let k = 1; k <= N; k++) chi += ((counts[k] || 0) - e) ** 2 / e;
    expect(chi, `chi2 ${chi.toFixed(1)} counts ${JSON.stringify(counts)}`).toBeLessThan(limit);
  });
}
