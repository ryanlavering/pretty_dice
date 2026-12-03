// Sphericity search for the "faceted and pushed-out" oddball dice (Pass 2 item 1): maximise inradius/circumradius of the orbit solid over the free seed parameters,
// subject to a minimum angle between adjacent face normals (the rolling-angle threshold) and numerals that still fit.
// Usage: node tools/oddball/sphericity.mjs [id ...]   (prints the table; --json writes seeds)
import './three-loader.mjs';
const O = await import('../../src/oddball.js');
const THREE = await import('three');
const P = await import('../../src/polyhedra.js');
const { orbit, group, hullFast, antipodeItems, faceFrame } = O;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Rolling-angle threshold (degrees) for N faces: 0.45 of the nearest-neighbour spacing of N points packed evenly on a sphere (hex packing, sqrt(8 pi / (sqrt(3) N)) rad). d120 -> 9.0, d60 -> 12.7, d48 -> 14.2, d24 -> 20.0. */
export const thresholdDeg = N => 0.45 * Math.sqrt(8 * Math.PI / (Math.sqrt(3) * N)) * 180 / Math.PI;

/** Metrics of the solid whose face normals are orbit(G, seed): {N, sph, minA, maxA, faces} or null when the orbit size or the facet set is wrong. */
export function metrics(G, seed, wantN) {
  const orb = orbit(G, seed); if (wantN && orb.length !== wantN) return null;
  let H; try { H = hullFast(orb); } catch (e) { return null; }
  if (H.length < 4) return null;
  let minD = 1e9; for (const f of H) minD = Math.min(minD, f.d);
  let minA = 1e9, maxA = 0;   // minA: closest pair of face normals (what cockFlatFor measures); maxA: the largest angle between faces that share an edge
  for (let i = 0; i < orb.length; i++) for (let j = i + 1; j < orb.length; j++) minA = Math.min(minA, Math.acos(Math.max(-1, Math.min(1, orb[i].dot(orb[j])))) * 180 / Math.PI);
  for (const f of H) { const p = f.pts, m = p.length; for (let k = 0; k < m; k++) maxA = Math.max(maxA, Math.acos(Math.max(-1, Math.min(1, p[k].dot(p[(k + 1) % m])))) * 180 / Math.PI); }
  // combinatorial signature: sizes of the hull faces (= dual vertex degrees) and the valence of every orbit point (= sides of that die face); a search must keep it, or the variants collapse into one solid
  const deg = new Array(orb.length).fill(0); for (const f of H) for (const q of f.idx) deg[q]++;
  const centro = orb.every(a => orb.some(b => a.dot(b) < -0.998)), sig = H.map(f => f.pts.length).sort().join('') + '|' + [...new Set(deg)].sort().join(',') + '|' + (centro ? 'c' : 'n');   // centro: a chiral or tetrahedral die must not gain an inversion centre (it would turn into the Oh/Ih solid of the same N)
  // shortest edge of the die (dual vertices of two hull faces that share an edge), relative to the circumradius: guards against searching right up to a cell boundary where an edge shrinks to nothing
  const ek = new Map(); H.forEach((f, fi) => { const m = f.idx.length; for (let k = 0; k < m; k++) { const a = f.idx[k], b = f.idx[(k + 1) % m], key = a < b ? a + ',' + b : b + ',' + a; (ek.get(key) || ek.set(key, []).get(key)).push(fi); } });
  const dv = H.map(f => f.n.clone().multiplyScalar(1 / f.d)); let minE = 1e9; for (const [, fs] of ek) if (fs.length === 2) minE = Math.min(minE, dv[fs[0]].distanceTo(dv[fs[1]]));
  return { N: orb.length, sph: minD, minA, maxA, nv: H.length, sig, minEdge: minE * minD };
}
/** Basis of the subspace of seeds that keep the orbit size (fixed space of the stabiliser of s0 in G). Returns an array of orthonormal vectors. */
export function freeBasis(G, s0) {
  const s = V(...s0).normalize(), H = G.filter(m => V(m[0] * s.x + m[1] * s.y + m[2] * s.z, m[3] * s.x + m[4] * s.y + m[5] * s.z, m[6] * s.x + m[7] * s.y + m[8] * s.z).distanceTo(s) < 1e-6);
  const Pm = new Array(9).fill(0); for (const m of H) for (let i = 0; i < 9; i++) Pm[i] += m[i] / H.length;
  const basis = []; for (const e of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) { let v = V(Pm[0] * e[0] + Pm[1] * e[1] + Pm[2] * e[2], Pm[3] * e[0] + Pm[4] * e[1] + Pm[5] * e[2], Pm[6] * e[0] + Pm[7] * e[1] + Pm[8] * e[2]); for (const b of basis) v.addScaledVector(b, -v.dot(b)); if (v.length() > 1e-6) basis.push(v.normalize()); }
  return basis;
}
/** Numeral sizes (cap / face inradius) of antipodeItems, and the face incircle / die inradius ratio. */
export function numeralInfo(o) {
  const v = o.verts(), R = Math.max(...v.map(x => x.length())); v.forEach(x => x.multiplyScalar(1 / R));
  const faces = P.hull(v), labs = o.labelFaces ? o.labelFaces(faces) : P.assignLabels(faces, o.labels);
  const fr = faces.map(faceFrame), inr = Math.min(...faces.map(f => f.d)), rel = Math.min(...fr.map(f => f.r)) / inr;
  let minSize = null; if (o.read === 'down' && o.layout === 'edges' && o.edgeNumbers) { const items = o.edgeNumbers(faces, labs), s = []; items.forEach(a => (a || []).forEach(it => s.push(it.size ?? O.ITEM_CAP))); minSize = Math.min(...s); }
  return { minSize, faceR: rel };
}
const cockFlatOf = (minA) => Math.max(.985, Math.cos(minA * Math.PI / 180 / 4));

export const MIN_EDGE = 0.15;   // shortest edge / circumradius a searched shape must keep
export function search(G, s0, wantN, T, { samples = 4000, seedRand = 1, loose = false } = {}) {
  const sig0 = metrics(G, s0, wantN).sig, B = freeBasis(G, s0); if (B.length < 2) return { fixed: true };
  let r = seedRand; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const mk = (x) => { const v = V(0, 0, 0); B.forEach((b, i) => v.addScaledVector(b, x[i])); return v.normalize().toArray(); };
  const score = (x) => { const m = metrics(G, mk(x), wantN); if (!m || m.minA < T || (loose ? m.sig.split('|').slice(1).join('|') !== sig0.split('|').slice(1).join('|') : m.sig !== sig0) || m.minEdge < MIN_EDGE) return null; return m; };
  let best = null, bx = null;
  const tryx = (x) => { const m = score(x); if (m && (!best || m.sph > best.sph)) { best = m; bx = x; } };
  for (let i = 0; i < samples; i++) { if (B.length === 2) { const t = Math.PI * rnd(); tryx([Math.cos(t), Math.sin(t)]); } else { tryx([rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1]); } }
  if (!best) return null;
  for (let step = 0.1; step > 1e-5; step *= 0.7) for (let it = 0; it < 30; it++) { const cand = bx.map(x => x + (rnd() * 2 - 1) * step); const m = score(cand); if (m && m.sph > best.sph) { best = m; bx = cand; } }
  return { seed: mk(bx), m: best, dim: B.length };
}
