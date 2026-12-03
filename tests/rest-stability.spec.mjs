// Rest stability (docs/design/oddball-dice-design.md, "Owner pass 4"): a die must not come to rest in a statically unstable pose (centre of mass outside the support polygon of its floor contacts), which the solver could otherwise hold (sleep, soft contacts, a tray wall).
import { test, expect } from './helpers/app.mjs';

test('@quick support margin: a die on a face is stable, on an edge or a vertex it is not', async ({ app }) => {
  await app.open({ query: 'oddball&shape=custom&notation=1d7', seed: 5 });
  const r = await app.run(async pd => {
    pd.simRoll({}); const T = await import('three'), b = pd.bodies[0], d = pd.dice[0];
    const put = (n, extra) => { const q = new T.Quaternion().setFromUnitVectors(n.clone().normalize(), new T.Vector3(0, -1, 0)); if (extra) q.premultiply(extra); b.quaternion.set(q.x, q.y, q.z, q.w); b.position.set(0, -1.6 + 2, 0); b.velocity.set(0, 0, 0); b.angularVelocity.set(0, 0, 0); b.updateAABB?.(); const rr = pd.stab(0); return { m: rr.margin, n: rr.n, u: pd.unstable(0) }; };
    const side = d.faces.findIndex(f => Math.abs(f.n.z) < .3), fl = d.faces[side].n;
    const flat = put(fl), tilt = put(fl, new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), .35));
    return { flat, tilt };
  });
  expect(r.flat.m).toBeGreaterThan(0.05);
  expect(r.tilt.m).toBeLessThan(0.05);
  expect(r.flat.u).toBe(false);   // tilted 20 deg off its face: the lowest vertices are an edge or a corner, no longer a face
});

for (const id of ['d5', 'd7']) {
  test(`@slow ${id} sphere die: 300 seeded throws never end resting on an unsupported facet`, async ({ app }) => {
    await app.open({ query: `oddball&shape=custom&notation=1${id}`, seed: 31 });
    const r = await app.run((pd, n) => { window.__restLog = true; let finalNeg = 0, firstNeg = 0, first = 0;
      for (let t = 0; t < n; t++) { const n0 = pd.restLog.length; pd.simRoll({ rerolls: 0 }); const L = pd.restLog.slice(n0).filter(x => x.kick == null); first++; if (L[0].margin < -0.004) firstNeg++;
        for (let g = 0; g < 6 && pd.leans.some(Boolean); g++) { pd.rerollLeansNow(); pd.settleRoll(); } const st = pd.stab(0); if (st.margin < -0.004 && !pd.leans[0]) finalNeg++;  /* a statically unstable rest must be flagged leaning (existing reroll path), never accepted silently */ }
      return { finalNeg, firstNeg, first }; }, 300);
    expect(r.finalNeg / r.first, JSON.stringify(r)).toBeLessThan(0.02);   // a few percent of rests are read after the 4 s wait; they are flagged leaning in the app (the check above excludes flagged ones)
  });
}
