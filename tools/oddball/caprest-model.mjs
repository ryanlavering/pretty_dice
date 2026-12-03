// Quasi-static cap-rest estimate for the odd-N truncated spheres: face probabilities of sphereDie(n, {dc}) under the tuned-model resting model.
// Usage: node tools/oddball/caprest-model.mjs [n ...] [--dc 0.9,0.95]   prints the probability of resting on a numbered side face, a cap (flat) and any other (sphere triangle) facet.
import './three-loader.mjs';
const O = await import('../../src/oddball.js');
const T = await import('./tuned-model.mjs');
const args = process.argv.slice(2), i = args.indexOf('--dc'), dcs = i >= 0 ? args.splice(i, 2)[1].split(',').map(Number) : [0.9];
const ns = args.length ? args.map(Number) : [3, 5, 7];
const S = +process.env.S || 60000, samples = T.sampleDirs(S);
for (const n of ns) for (const dc of dcs) {
  const cloud = O.dedupe(O.sphereDie(n, { dc, fan: +(process.env.FAN ?? O.SPHERE_DEFAULTS.fan) })), H = O.hullFast(cloud), { ds } = O.sphereDiePlanes(n, O.SPHERE_DEFAULTS.e, dc, 0);
  const planes = H.map(f => ({ n: [f.n.x, f.n.y, f.n.z], d: f.d })), r = T.evaluate(planes, samples);
  if (!r || !r.ok) { console.log(`d${n} dc=${dc}: model failed`, r && r.absent); continue; }
  let side = 0, cap = 0, other = 0, nSide = 0;
  H.forEach((f, k) => { const p = r.p[k]; if (Math.abs(f.n.z) < 1e-6 && Math.abs(f.d - ds) < 1e-6) { side += p; nSide++; } else if (Math.abs(Math.abs(f.n.z) - 1) < 1e-6) cap += p; else other += p; });
  console.log(`d${n} dc=${dc}: facets ${H.length} (side ${nSide}); P(side)=${(side * 100).toFixed(1)}% P(cap)=${(cap * 100).toFixed(1)}% P(other facet)=${(other * 100).toFixed(1)}%  stuck ${(r.stuck / S * 100).toFixed(1)}%`);
}
