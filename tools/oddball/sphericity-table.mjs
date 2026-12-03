// Sphericity table for Pass 2 item 1 / 2: old vs new inradius/circumradius, adjacent-face angles, cockFlat, numeral size. Prints a markdown table and a JSON map of the chosen seeds.
// Usage: node tools/oddball/sphericity-table.mjs [--search]   (without --search it reads the seeds that src/oddball.js now uses)
import './three-loader.mjs';
const S = await import('./sphericity.mjs');
const P = await import('../../src/polyhedra.js');
const O = await import('../../src/oddball.js');
const search = process.argv.includes('--search');
const rows = [], seeds = {};
for (const o of P.ODDBALLS) {
  if (!O.ROUND_SHAPES.includes(o.id)) continue;
  const G = O.group(o.pgroup), spiky = O.SPIKY_SEEDS[o.id] || o.seed, m0 = S.metrics(G, spiky, 0), T = S.thresholdDeg(m0.N);
  let seed = o.seed;
  if (search) { const r = S.search(G, spiky, m0.N, T, { samples: +process.env.SAMP || 3000 }); if (r && r.m) { seed = r.seed; } }
  const m1 = S.metrics(G, seed, 0); seeds[o.id] = seed.map(x => +x.toFixed(8));
  const ni = S.numeralInfo(Object.assign(Object.create(o), { verts: () => O.orbitSolid(P.hull, G, seed) }));
  rows.push(`| ${o.id} | ${m0.sph.toFixed(3)} | ${m1.sph.toFixed(3)} | ${m1.minA.toFixed(1)} / ${m1.maxA.toFixed(1)} | ${T.toFixed(1)} | ${(Math.max(.985, Math.cos(m1.minA * Math.PI / 720))).toFixed(4)} | ${ni.minSize == null ? 'std fit' : ni.minSize.toFixed(2)} | ${ni.faceR.toFixed(2)} |`);
}
console.log('| shape | old ratio | new ratio | min / max adjacent angle (deg) | threshold (deg) | cockFlat | numeral cap / face inradius (min) | face inradius / die inradius (min) |\n|---|---|---|---|---|---|---|---|\n' + rows.join('\n'));
console.log(JSON.stringify(seeds));
