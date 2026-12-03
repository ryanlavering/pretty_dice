// d7~gum: C3-symmetric 7-plane tuned die (Pass 3 item 3). Usage: node tools/oddball/gum.mjs [--pack] [--tune] [--S 200000]
// --pack: Tammes search for 7 points (unconstrained vs C3: 1 axis point + 2 rings of 3). --tune: equalise the modelled resting probability of the 7 faces (1 + 3 + 3) with directions fixed by the C3 packing.
import { evaluate, sampleDirs, assess, pack } from './tuned-model.mjs';
const args = process.argv.slice(2), S = +(args[args.indexOf('--S') + 1] || 100000);
const rad = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sph = (t, p) => [Math.sin(t) * Math.cos(p), Math.sin(t) * Math.sin(p), Math.cos(t)];
const minSep = P => { let m = 4; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) m = Math.min(m, Math.acos(Math.max(-1, Math.min(1, dot(P[i], P[j]))))); return m / rad; };
export function c3Points(a, b, psi) { const P = [[0, 0, 1]]; for (let k = 0; k < 3; k++) P.push(sph(a * rad, 120 * k * rad)); for (let k = 0; k < 3; k++) P.push(sph(b * rad, (120 * k + psi) * rad)); return P; }
function packSearch() {
  // unconstrained: many random starts, hill-climb on min separation with shrinking steps
  let rng = 12345; const R = () => (rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0) / 4294967296;
  const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
  let bestU = 0;
  for (let s = 0; s < 300; s++) { let P = Array.from({ length: 7 }, () => norm([R() - .5, R() - .5, R() - .5])), m = minSep(P);
    for (let st = 0.3; st > 1e-5; st *= 0.7) for (let it = 0; it < 400; it++) { const i = Math.floor(R() * 7), Q = P.map(p => p.slice()); Q[i] = norm(Q[i].map(x => x + st * (R() - .5))); const mm = minSep(Q); if (mm >= m) { P = Q; m = mm; } }
    bestU = Math.max(bestU, m); }
  // C3: params a, b, psi
  let best = { m: 0 };
  for (let a = 30; a <= 90; a += 1) for (let b = 90; b <= 150; b += 1) for (let psi = 0; psi < 120; psi += 2) { const m = minSep(c3Points(a, b, psi)); if (m > best.m) best = { m, a, b, psi }; }
  for (let st = 0.5; st > 1e-4; st *= 0.7) for (let it = 0; it < 300; it++) { const c = { a: best.a + st * (R() - .5), b: best.b + st * (R() - .5), psi: best.psi + st * (R() - .5) }; const m = minSep(c3Points(c.a, c.b, c.psi)); if (m > best.m) best = { m, ...c }; }
  return { unconstrained: bestU, c3: best };
}
if (args.includes('--pack')) { const r = packSearch(); console.log('7-point Tammes optimum (unconstrained search): ' + r.unconstrained.toFixed(3) + ' deg; known 77.870'); console.log('C3 (1 axis + ring a + ring b) best: min separation ' + r.c3.m.toFixed(3) + ' deg at a=' + r.c3.a.toFixed(3) + ' b=' + r.c3.b.toFixed(3) + ' psi=' + r.c3.psi.toFixed(3)); }
export function planesFor(dirs, d) { return dirs.map((n, i) => ({ n, d: d[i] })); }
export function tuneC3(dirs, o = {}) {
  const samples = sampleDirs(S); let best = null;
  const tryD = (d0, dA) => { const d = [d0, dA, dA, dA, 1, 1, 1], ev = evaluate(planesFor(dirs, d), samples); if (!ev || !ev.ok) return; const err = Math.max(...ev.p.map(q => Math.abs(q * 7 - 1))); if (!best || err < best.err) best = { err, planes: planesFor(dirs, d), p: ev.p, d: [d0, dA, 1] }; };
  for (let i = 0; i <= 16; i++) for (let j = 0; j <= 16; j++) tryD(0.8 + 0.8 * i / 16, 0.8 + 0.8 * j / 16);   // coarse scan: the resting probabilities are not smooth enough for Newton
  for (let w = 0.05; w > 0.0005; w *= 0.6) { const c = best.d; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) tryD(c[0] + w * i / 3, c[1] + w * j / 3); }
  return best;
}
if (args.includes('--tune')) {
  const bArg = +(args[args.indexOf('--b') + 1] || 122), r = { a: 77.87, b: bArg, psi: 60 }, dirs = c3Points(r.a, r.b, r.psi), t = tuneC3(dirs); r.m = minSep(dirs); console.log('directions a/b/psi', r.a, r.b, r.psi, 'min separation', r.m.toFixed(2), 'deg (Tammes optimum 77.87: the tuned die trades separation for equal faces)');
  console.log('depths d0,dA,dB', t.d.map(x => x.toFixed(4)).join(' '), 'max|pN-1|', (t.err * 100).toFixed(2) + '%', 'p', t.p.map(x => (x * 100).toFixed(2)).join(' '));
  const a = assess(t.planes, 400000); console.log('assess', JSON.stringify({ maxRel: a.maxRel, minInr: a.minInr, off: a.off, nV: a.nV }));
  console.log('planes', JSON.stringify(t.planes.map(p => ({ n: p.n.map(x => +x.toFixed(6)), d: +p.d.toFixed(6) }))));
}
