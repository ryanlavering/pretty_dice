// Pass 3 item 4: per-shape range of the Roundness slider. seed(u) = normalize((1-u) spiky + u default); the slider value is u x 100 (100 = the spherical default). Walks u from 1 down while the orbit keeps size N and the
// combinatorial signature, the closest face pair stays at or above the rolling-angle threshold, the shortest edge stays at 0.15 of the circumradius and faces stay congruent. Prints the lowest valid percent per shape and a JSON map.
import './three-loader.mjs';
const S = await import('./sphericity.mjs'), P = await import('../../src/polyhedra.js'), O = await import('../../src/oddball.js');
const nrm = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, out = {}, rows = [];
for (const o of P.ODDBALLS) {
  if (!O.ROUND_SHAPES.includes(o.id)) continue;
  const G = O.group(o.pgroup), def = nrm(o.seed), spiky = nrm(O.SPIKY_SEEDS[o.id]), m0 = S.metrics(G, def, 0), T = S.thresholdDeg(m0.N); let lo = 100, why = 'reaches the spiky end';
  for (let pct = 100; pct >= 0; pct--) { const u = pct / 100, seed = nrm(def.map((x, i) => u * x + (1 - u) * spiky[i])), m = S.metrics(G, seed, m0.N);
    let bad = !m ? 'orbit size' : m.sig !== m0.sig ? 'signature' : m.minA < T ? 'rolling angle' : m.minEdge < S.MIN_EDGE ? 'short edge' : null;
    if (!bad && pct % 5 === 0 && !O.testIsohedron(P.hull, G, seed)) bad = 'not congruent';
    if (bad) { why = bad; break; } lo = pct; }
  out[o.id] = lo; const mm = S.metrics(G, nrm(def.map((x, i) => lo / 100 * x + (1 - lo / 100) * spiky[i])), m0.N);
  rows.push(`| ${o.id} | ${m0.N} | ${lo} | ${why} | ${m0.sph.toFixed(3)} -> ${mm.sph.toFixed(3)} | ${mm.minA.toFixed(1)} (${T.toFixed(1)}) |`); }
console.log('| shape | N | lowest slider value | stops because | sphericity default -> lowest | min angle at lowest (threshold) |\n|---|---|---|---|---|---|\n' + rows.join('\n')); console.log(JSON.stringify(out));
