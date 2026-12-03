// Engine contact-order fix (docs/design/oddball-dice-design.md, "Engine contact-order fix").
// cannon-es solves contacts with Gauss-Seidel in a fixed order (the order the narrowphase emits them, which follows the collider's vertex and face order), so the same contacts win every time and some faces come up more often. Two remedies, both deterministic per roll:
//  1. SymGSSolver: symmetric Gauss-Seidel. The sweep direction alternates every iteration, and the direction it starts in alternates every step, so the last sweep (the one that dominates the result) is forward in half of the steps.
//  2. permuteCollider: a seeded permutation of the collider's vertex and face order, drawn per roll from a stream of its own (the app rng is not touched).
import * as CANNON from 'cannon-es';

/** Index of the j-th equation visited in sweep `sweep` of `n` equations: forward when (sweep + phase) is even, backward when odd. Exported for the unit test. */
export const sweepIndex = (sweep, phase, j, n) => ((sweep + phase) & 1) ? n - 1 - j : j;

const _invCs = [], _Bs = [], _lambda = [];
/** cannon-es GSSolver.solve with the equation order alternating (a copy of the library loop; only the index mapping differs). */
export class SymGSSolver extends CANNON.GSSolver {
  constructor(rnd = null) { super(); this.phase = 0; this.sweeps = null; this.rnd = rnd; this.quiet = false; }   // quiet: set by the app while every die is slow, so the resting pose is not shaken (a shuffled sweep leaves a little more residual tilt)   // rnd: optional per-roll uniform stream; when set the equation order is shuffled every step   // sweeps: optional array that records the direction of each sweep (tests)
  solve(dt, world) {
    let iter = 0; const maxIter = this.iterations, tolSquared = this.tolerance * this.tolerance, equations = this.equations, Neq = equations.length, bodies = world.bodies, Nbodies = bodies.length, h = dt;
    const phase = this.phase; this.phase ^= 1;
    if (this.rnd && !this.quiet) for (let i = Neq - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)), t = equations[i]; equations[i] = equations[j]; equations[j] = t; }
    if (Neq !== 0) for (let i = 0; i !== Nbodies; i++) bodies[i].updateSolveMassProperties();
    const invCs = _invCs, Bs = _Bs, lambda = _lambda; invCs.length = Neq; Bs.length = Neq; lambda.length = Neq;
    for (let i = 0; i !== Neq; i++) { const c = equations[i]; lambda[i] = 0.0; Bs[i] = c.computeB(h); invCs[i] = 1.0 / c.computeC(); }
    if (Neq !== 0) {
      for (let i = 0; i !== Nbodies; i++) { const b = bodies[i]; b.vlambda.set(0, 0, 0); b.wlambda.set(0, 0, 0); }
      for (iter = 0; iter !== maxIter; iter++) {
        let deltalambdaTot = 0.0; if (this.sweeps) this.sweeps.push((iter + phase) & 1);
        for (let jj = 0; jj !== Neq; jj++) {
          const j = sweepIndex(iter, phase, jj, Neq), c = equations[j], lambdaj = lambda[j];
          const GWlambda = c.computeGWlambda(); let deltalambda = invCs[j] * (Bs[j] - GWlambda - c.eps * lambdaj);
          if (lambdaj + deltalambda < c.minForce) deltalambda = c.minForce - lambdaj; else if (lambdaj + deltalambda > c.maxForce) deltalambda = c.maxForce - lambdaj;
          lambda[j] += deltalambda; deltalambdaTot += deltalambda > 0.0 ? deltalambda : -deltalambda; c.addToWlambda(deltalambda);
        }
        if (deltalambdaTot * deltalambdaTot < tolSquared) break;
      }
      for (let i = 0; i !== Nbodies; i++) { const b = bodies[i], v = b.velocity, w = b.angularVelocity; b.vlambda.vmul(b.linearFactor, b.vlambda); v.vadd(b.vlambda, v); b.wlambda.vmul(b.angularFactor, b.wlambda); w.vadd(b.wlambda, w); }
      let l = equations.length; const invDt = 1 / h; while (l--) equations[l].multiplier = lambda[l] * invDt;
    }
    return iter;
  }
}

/** Seeded Fisher-Yates permutation of 0..n-1 from a uniform [0,1) generator. */
export function permutation(n, rnd) { const p = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return p; }

/** Collider arrays with the vertex order and the face order permuted (and each face's start vertex rotated, which keeps its winding): same solid, different narrowphase order. `verts` are {x,y,z}, `faces` arrays of vertex indices. */
export function permuteCollider(verts, faces, rnd) {
  const pv = permutation(verts.length, rnd), inv = new Array(verts.length); pv.forEach((old, nw) => { inv[old] = nw; });
  const pf = permutation(faces.length, rnd);
  return { vertices: pv.map(o => verts[o]), faces: pf.map(fi => { const f = faces[fi], r = Math.floor(rnd() * f.length); return f.map((_, k) => inv[f[(k + r) % f.length]]); }) };
}

/** Per-roll stream: the n-th roll of a seeded app (seed != 0) always gets the same stream, independent of the app rng; an unseeded app uses Math.random. */
export const rollOrderRng = (seed, rollNo, mk) => seed ? mk((seed * 2654435761 + rollNo * 40503 + 12345) >>> 0) : Math.random;
