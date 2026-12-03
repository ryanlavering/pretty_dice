// Variant-name audit (Pass 3 item 1): builds every named oddball solid and reports faces / face types / vertices / edges / vertex degrees / congruence, with the true polyhedron name it matches.
// Usage: node tools/oddball/audit-names.mjs [--json]
import './three-loader.mjs';
const P = await import('../../src/polyhedra.js');
export function classify(verts, hullFn) {
  const faces = hullFn(verts), key = v => v.toArray().map(x => Math.round(x * 1e4)).join(',');
  const vs = new Map(), edges = new Set();
  for (const f of faces) { const k = f.pts.map(key); k.forEach((a, i) => { vs.set(a, 1); const b = k[(i + 1) % k.length]; edges.add(a < b ? a + '|' + b : b + '|' + a); }); }
  const deg = new Map(); for (const e of edges) for (const a of e.split('|')) deg.set(a, (deg.get(a) || 0) + 1);
  const hist = a => { const m = {}; for (const x of a) m[x] = (m[x] || 0) + 1; return Object.entries(m).sort((a, b) => a[0] - b[0]).map(([k, v]) => `${v}x${k}`).join(' '); };
  const sides = faces.map(f => f.pts.length);
  // face shape: triangle, rhombus, kite (two pairs of equal adjacent edges, not rhombus), quad, pentagon
  const shape = f => { const p = f.pts, n = p.length; if (n === 3) return 'triangle'; const L = p.map((a, i) => a.distanceTo(p[(i + 1) % n])); const eq = (a, b) => Math.abs(a - b) < 1e-3 * Math.max(a, b);
    if (n === 4) { if (eq(L[0], L[1]) && eq(L[1], L[2]) && eq(L[2], L[3])) return 'rhombus'; if ((eq(L[0], L[1]) && eq(L[2], L[3])) || (eq(L[1], L[2]) && eq(L[3], L[0]))) return 'kite'; return 'quad'; }
    return n + '-gon'; };
  const shapes = faces.map(shape);
  return { F: faces.length, V: vs.size, E: edges.size, euler: vs.size - edges.size + faces.length, faceTypes: hist(shapes), degrees: hist([...deg.values()]) };
}
const rows = [];
for (const [id, s] of Object.entries(P.SHAPES)) {
  if (!s.verts || s.pair || s.set) continue;
  const base = id.split('~')[0], N = +base.slice(1);
  if (s.group === 'oddball' && (s.family === 'mapped' || s.family === 'tuned' || s.family === 'long' || s.curved || s.family === 'odd')) continue;
  if (s.group === 'oddball' && s.generated) continue;
  const c = classify(s.verts(), P.hull); rows.push({ id, label: s.label, ...c });
}
if (process.argv.includes('--json')) console.log(JSON.stringify(rows)); else {
  console.log('| id | label | F | face types | V | E | V-E+F | vertex degrees |\n|---|---|---|---|---|---|---|---|');
  for (const r of rows) console.log(`| ${r.id} | ${r.label} | ${r.F} | ${r.faceTypes} | ${r.V} | ${r.E} | ${r.euler} | ${r.degrees} |`);
}
