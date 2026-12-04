// Tuned truncated spheres: polytope from N planes, quasi-static resting model, tuner. Pure math (no browser). See docs/design/oddball-dice-design.md, "Tuned truncated spheres".
import './three-loader.mjs';
const { hullFast } = await import('../../src/oddball.js');
const THREE = await import('three');
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** Even spread of N unit vectors: Fibonacci spiral, then a few repulsion iterations (deterministic). */
export function seedDirs(N, iters = 0) {
  let P = []; const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) { const z = 1 - (2 * i + 1) / N, r = Math.sqrt(1 - z * z); P.push([r * Math.cos(ga * i), r * Math.sin(ga * i), z]); }
  const sp = Math.sqrt(4 * Math.PI / N);
  for (let it = 0; it < iters; it++) {
    const F = P.map(() => [0, 0, 0]);
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const d = [P[i][0] - P[j][0], P[i][1] - P[j][1], P[i][2] - P[j][2]], l2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] + 1e-9, k = 1 / (l2 * l2);   // 1/r^3 repulsion
      for (let a = 0; a < 3; a++) { F[i][a] += d[a] * k; F[j][a] -= d[a] * k; } }
    const fm = Math.max(...F.map(f => Math.hypot(...f))) || 1, step = 0.25 * sp * (1 - it / iters) + 0.01 * sp;
    P = P.map((p, i) => { const f = F[i], dt = f[0] * p[0] + f[1] * p[1] + f[2] * p[2], t = [p[0] + step * (f[0] - dt * p[0]) / fm, p[1] + step * (f[1] - dt * p[1]) / fm, p[2] + step * (f[2] - dt * p[2]) / fm], l = Math.hypot(...t); return [t[0] / l, t[1] / l, t[2] / l]; });
  }
  return P;
}

/** Polytope {n_i . x <= d_i}: planes = [{n:[x,y,z] unit, d}]. Returns null if the origin is not inside. Faces: per present plane, vertex ring (CCW from outside). */
export function polytope(planes) {
  const N = planes.length;
  if (planes.some(p => !(p.d > 1e-3))) return null;
  const pts = planes.map(p => V3(p.n[0] / p.d, p.n[1] / p.d, p.n[2] / p.d));
  const H = hullFast(pts);                       // faces of the dual: one per polytope vertex
  const verts = H.map(f => [f.n.x / f.d, f.n.y / f.d, f.n.z / f.d]);
  const rings = planes.map(() => null); const members = planes.map(() => []);
  H.forEach((f, vi) => { for (const k of f.idx) members[k].push(vi); });
  const present = members.map(m => m.length >= 3);
  for (let i = 0; i < N; i++) if (present[i]) {   // order the ring CCW seen from outside
    const n = planes[i].n, ms = members[i], c = [0, 0, 0]; ms.forEach(v => { for (let a = 0; a < 3; a++) c[a] += verts[v][a] / ms.length; });
    const e1 = norm(sub(verts[ms[0]], c)), e2 = cross(n, e1);
    rings[i] = ms.slice().sort((a, b) => Math.atan2(dot(sub(verts[a], c), e2), dot(sub(verts[a], c), e1)) - Math.atan2(dot(sub(verts[b], c), e2), dot(sub(verts[b], c), e1)));
  }
  return { planes, verts, rings, present };
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };

/** Centroid of the homogeneous solid (tetrahedra from the origin, which is inside). */
export function centroid(P) {
  const c = [0, 0, 0]; let W = 0;
  P.rings.forEach((r, i) => { if (!r) return; const a = P.verts[r[0]]; for (let k = 1; k < r.length - 1; k++) { const b = P.verts[r[k]], d = P.verts[r[k + 1]], w = Math.abs(dot(a, cross(b, d))) / 6; for (let q = 0; q < 3; q++) c[q] += w * (a[q] + b[q] + d[q]) / 4; W += w; } });
  return c.map(x => x / W);
}

/** Static data for the flow: vertex adjacency, face of each directed edge, stable flags and topple targets. */
export function flowTables(P, c) {
  const nV = P.verts.length, N = P.planes.length, adj = Array.from({ length: nV }, () => []), edgeFace = new Map();
  P.rings.forEach((r, i) => { if (!r) return; for (let k = 0; k < r.length; k++) { const a = r[k], b = r[(k + 1) % r.length]; edgeFace.set(a * nV + b, i); if (!adj[a].includes(b)) adj[a].push(b); if (!adj[b].includes(a)) adj[b].push(a); } });
  const next = Array(N).fill(-1), stable = Array(N).fill(false), margin = Array(N).fill(0);
  P.rings.forEach((r, i) => { if (!r) return; const pl = P.planes[i], n = pl.n, t = pl.d - dot(n, c), foot = [c[0] + n[0] * t, c[1] + n[1] * t, c[2] + n[2] * t]; let worst = 0, wk = -1, best = 1e9;
    for (let k = 0; k < r.length; k++) { const a = P.verts[r[k]], b = P.verts[r[(k + 1) % r.length]], o = norm(cross(sub(b, a), n)), v = dot(sub(foot, a), o); if (v > worst) { worst = v; wk = k; } best = Math.min(best, -v); }
    margin[i] = best;
    if (wk < 0) { stable[i] = true; next[i] = i; } else { const a = r[wk], b = r[(wk + 1) % r.length]; next[i] = edgeFace.get(b * nV + a) ?? i; } });
  // face reached by repeated toppling
  const fin = next.map((x, i) => { if (!P.rings[i]) return -1; let f = i, g = 0; while (next[f] !== f && g++ < 400) f = next[f]; return f; });
  return { adj, edgeFace, nV, stable, margin, next, fin };
}

/** Fibonacci sample of down-directions (flat Float64Array, 3 per sample). */
export function sampleDirs(S) { const g = new Float64Array(3 * S), ga = Math.PI * (3 - Math.sqrt(5)); for (let i = 0; i < S; i++) { const z = 1 - (2 * i + 1) / S, r = Math.sqrt(1 - z * z); g[3 * i] = r * Math.cos(ga * i); g[3 * i + 1] = r * Math.sin(ga * i); g[3 * i + 2] = z; } return g; }

/** Quasi-static resting distribution: counts per plane (N) over the sample directions. Steepest descent of the CoM height. */
export function restCounts(P, samples, c = centroid(P), T = flowTables(P, c)) {
  const N = P.planes.length, S = samples.length / 3, cnt = new Float64Array(N), vs = P.verts, nV = vs.length, VX = new Float64Array(nV * 3);
  vs.forEach((v, i) => { VX[3 * i] = v[0]; VX[3 * i + 1] = v[1]; VX[3 * i + 2] = v[2]; });
  const faceOfEdge = (a, b) => T.edgeFace.get(a * nV + b);
  let stuck = 0;
  for (let s = 0; s < S; s++) {
    let gx = samples[3 * s], gy = samples[3 * s + 1], gz = samples[3 * s + 2];
    let v = 0, bv = -1e9; for (let i = 0; i < nV; i++) { const h = VX[3 * i] * gx + VX[3 * i + 1] * gy + VX[3 * i + 2] * gz; if (h > bv) { bv = h; v = i; } }
    let face = -1, guard = 0;
    while (face < 0 && guard++ < 60) {                       // vertex contact: roll along the great circle away from (v - c)
      const ux = VX[3 * v] - c[0], uy = VX[3 * v + 1] - c[1], uz = VX[3 * v + 2] - c[2], ud = ux * gx + uy * gy + uz * gz;
      let tx = -(ux - ud * gx), ty = -(uy - ud * gy), tz = -(uz - ud * gz); const tl = Math.hypot(tx, ty, tz); if (tl < 1e-12) break; tx /= tl; ty /= tl; tz /= tl;
      let bs = Math.PI, w = -1;
      for (const q of T.adj[v]) { const ex = VX[3 * v] - VX[3 * q], ey = VX[3 * v + 1] - VX[3 * q + 1], ez = VX[3 * v + 2] - VX[3 * q + 2], a = ex * gx + ey * gy + ez * gz, b = ex * tx + ey * ty + ez * tz; if (b < 0) { const sa = Math.atan2(Math.max(a, 0), -b); if (sa < bs) { bs = sa; w = q; } } }
      if (w < 0) break;
      const cs = Math.cos(bs), sn = Math.sin(bs); gx = gx * cs + tx * sn; gy = gy * cs + ty * sn; gz = gz * cs + tz * sn;
      // edge contact v-w: rotate about the edge toward the lower of the two adjacent faces
      const A = faceOfEdge(v, w), B = faceOfEdge(w, v); if (A === undefined || B === undefined) break;
      let ex = VX[3 * w] - VX[3 * v], ey = VX[3 * w + 1] - VX[3 * v + 1], ez = VX[3 * w + 2] - VX[3 * v + 2]; const el = Math.hypot(ex, ey, ez); ex /= el; ey /= el; ez /= el;
      const e = [ex, ey, ez], g = [gx, gy, gz], vc = [VX[3 * v] - c[0], VX[3 * v + 1] - c[1], VX[3 * v + 2] - c[2]], vd = dot(vc, e), bd = norm([vc[0] - vd * ex, vc[1] - vd * ey, vc[2] - vd * ez]);
      const ang = (p, q) => Math.atan2(dot(e, cross(p, q)), dot(p, q)), sg = ang(bd, g), nA = P.planes[A].n, nB = P.planes[B].n, aA = ang(g, nA), aB = ang(g, nB);
      face = (sg >= 0 ? (aA >= aB ? A : B) : (aA <= aB ? A : B));
      // bd->g positive means g lies on the positive side: it moves further positive: pick the face at the larger positive angle
    }
    if (face < 0) { stuck++; continue; }
    const f = T.fin[face]; if (f >= 0) cnt[f]++;
  }
  return { cnt, stuck, S };
}

/** Face probabilities of a plane set under the model ({p, maxRel, stuck, ok}). */
export function evaluate(planes, samples) {
  const P = polytope(planes); if (!P) return null; const N = planes.length;
  if (P.present.some(x => !x)) return { P, ok: false, absent: P.present.filter(x => !x).length };
  const c = centroid(P), T = flowTables(P, c), r = restCounts(P, samples, c, T), p = Array.from(r.cnt, x => x / r.S);
  let maxRel = 0; p.forEach(x => { maxRel = Math.max(maxRel, Math.abs(x * N - 1)); });
  return { P, c, T, p, maxRel, stuck: r.stuck, ok: true };
}

/** Tune plane depths (and optionally directions) so every p_i -> 1/N. Deterministic; returns {planes, maxRel, iters}. */
export function tune(N, o = {}) {
  const { S = Math.max(20000, 300 * N), iters = 120, target = 0.02, eta = 0.6, seedIters = 150, d0 = 0.85 } = o;
  const samples = sampleDirs(S);
  let dirs = seedDirs(N, seedIters), d = dirs.map(() => d0), best = null;
  const mk = () => dirs.map((n, i) => ({ n, d: d[i] }));
  let it = 0, step = eta;
  for (; it < iters; it++) {
    const ev = evaluate(mk(), samples);
    if (!ev || !ev.ok) { // lost a face: pull depths toward the mean and retry smaller
      d = d.map((x, i) => x + 0.5 * (d0 - x)); step *= 0.7; continue; }
    if (!best || ev.maxRel < best.maxRel) best = { planes: mk(), maxRel: ev.maxRel, p: ev.p, it };
    if (ev.maxRel < target) break;
    const sgn = o.sign ?? 1;
    d = d.map((x, i) => Math.min(1.3, Math.max(0.5, x * (1 + sgn * step * (ev.p[i] * N - 1) / N * Math.min(N, 8))))); // gain scaled by N
    if (it % 20 === 19) step *= 0.8;
  }
  return { ...best, iters: it };
}

/** Face inradius (area centroid to the nearest edge, as the atlas frames it) divided by the circumradius, per face. */
export function inradii(P) {
  const R = Math.max(...P.verts.map(v => Math.hypot(...v)));
  return P.rings.map((r, i) => { if (!r) return 0; const n = P.planes[i].n, p0 = P.verts[r[0]], C = [0, 0, 0]; let A = 0;
    for (let k = 1; k < r.length - 1; k++) { const a = P.verts[r[k]], b = P.verts[r[k + 1]], w = Math.hypot(...cross(sub(a, p0), sub(b, p0))); for (let q = 0; q < 3; q++) C[q] += w * (p0[q] + a[q] + b[q]) / 3; A += w; }
    C.forEach((_, q) => C[q] /= A); let m = 1e9;
    for (let k = 0; k < r.length; k++) { const a = P.verts[r[k]], b = P.verts[r[(k + 1) % r.length]], o = norm(cross(sub(b, a), n)); m = Math.min(m, -dot(sub(C, a), o)); }
    return m / R; });
}

/** Full-precision check on a larger sample set (independent of the tuning samples). */
export function assess(planes, S = 400000) {
  const ev = evaluate(planes, sampleDirs(S)); if (!ev || !ev.ok) return { ok: false };
  const ir = inradii(ev.P); return { ok: true, maxRel: ev.maxRel, p: ev.p, minInr: Math.min(...ir), meanInr: ir.reduce((a, b) => a + b, 0) / ir.length, stuck: ev.stuck, off: Math.hypot(...ev.c), nV: ev.P.verts.length };
}

/** Pack planes as dual points q = n/d, int16 at 1/Q (Q = 8192), base64 (little endian). Unpack gives {n,d}. */
export const Q = 8192;
export function pack(planes) { const a = new Int16Array(planes.length * 3); planes.forEach((p, i) => { for (let k = 0; k < 3; k++) a[3 * i + k] = Math.round(p.n[k] / p.d * Q); }); return Buffer.from(a.buffer).toString('base64'); }
export function unpack(b64) { const b = Buffer.from(b64, 'base64'), a = new Int16Array(b.buffer, b.byteOffset, b.length / 2), out = []; for (let i = 0; i < a.length; i += 3) { const q = [a[i] / Q, a[i + 1] / Q, a[i + 2] / Q], l = Math.hypot(...q); out.push({ n: [q[0] / l, q[1] / l, q[2] / l], d: 1 / l }); } return out; }

/* ---------- table file (src/oddball-tuned.js) ---------- */
import { writeFileSync, existsSync, readFileSync } from 'node:fs';
export const TABLE_FILE = new URL('../../src/oddball-tuned.js', import.meta.url).pathname;
export async function readTable(file = TABLE_FILE) { if (!existsSync(file)) return { table: {}, meta: {} }; const m = await import(file + '?t=' + Date.now()); return { table: { ...m.TUNED }, meta: { ...m.TUNED_META }, engine: m.TUNED_ENGINE || null }; }
export function writeTable(table, meta, file = TABLE_FILE, engine = null, stamp = null) {   // stamp {N: engineVersion}: per-entry engine of the last calibration, merged into TUNED_ENGINE_BY_N (the file-wide TUNED_ENGINE stays as it is unless engine is given)
  const by = (() => { const m = existsSync(file) && /TUNED_ENGINE_BY_N = (\{[^}]*\})/.exec(readFileSync(file, 'utf8')); return m ? JSON.parse(m[1]) : {}; })(); if (stamp) Object.assign(by, stamp);   // engine: src/engine-version.js ENGINE_VERSION the calibration was measured under; null keeps the stamp already in the file
  if (engine == null && existsSync(file)) { const m = /TUNED_ENGINE = '([^']*)'/.exec(readFileSync(file, 'utf8')); engine = m ? m[1] : 'unknown'; } engine = engine || 'unknown';
  const keys = Object.keys(table).map(Number).sort((a, b) => a - b);
  writeFileSync(file, `// Generated by tools/oddball/tune-all.mjs and calibrate.mjs (do not edit): tuned truncated sphere planes for dN~tuned. Per N: N dual points q = n/d as little-endian int16 (x, y, z, scale 1/${Q}), base64.\n// TUNED_META[N] = [max |p_i N - 1| x1000 by the resting model, min face inradius/circumradius x1000, tune ms, calibration rounds against the engine, max |p_i N - 1| x1000 measured in the engine at the last round (0 = not calibrated)].\nexport const TUNED_ENGINE = '${engine}';   // file-wide stamp: the engine version the table was last fully calibrated under (src/engine-version.js); older than ENGINE_VERSION = stale unless the entry is in TUNED_ENGINE_BY_N\nexport const TUNED_ENGINE_BY_N = ${JSON.stringify(by)};   // per entry: engine version of its last calibration (absent = only the file-wide TUNED_ENGINE applies)\nexport const TUNED_Q = ${Q};\nexport const TUNED = {\n${keys.map(k => `${k}:'${table[k]}'`).join(',\n')}\n};\nexport const TUNED_META = {\n${keys.map(k => `${k}:[${meta[k].join(',')}]`).join(',\n')}\n};\n`);
  return readFileSync(file).length;
}
