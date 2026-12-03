// Pass 3 item 2: quasi-static model scan of the sphere-die end geometry. Prints P(rest on a numbered side face) per config and die.
// Usage: node tools/oddball/sphere-scan.mjs '{"spike":0.25,"fan":1.2}' ... [--n 5,7,9,13]   (each argument is a JSON override of SPHERE_DEFAULTS)
import './three-loader.mjs';
const O = await import('../../src/oddball.js'), T = await import('./tuned-model.mjs');
const args = process.argv.slice(2), i = args.indexOf('--n'), ns = i >= 0 ? args.splice(i, 2)[1].split(',').map(Number) : [5, 7, 9, 13];
const S = +process.env.S || 30000, samples = T.sampleDirs(S);
for (const cfg of args.length ? args : ['{}']) {
  globalThis.__SPHERE_OVERRIDE = JSON.parse(cfg); const out = [];
  for (const n of ns) {
    const H = O.hullFast(O.dedupe(O.sphereDie(n))), r = T.evaluate(H.map(f => ({ n: [f.n.x, f.n.y, f.n.z], d: f.d })), samples);
    if (!r || !r.ok) { out.push(`d${n} model failed`); continue; }
    let side = 0; H.forEach((f, k) => { if (Math.abs(f.n.z) < 1e-6) side += r.p[k]; });
    out.push(`d${n} ${(100 - side * 100).toFixed(1)}%`);
  }
  console.log(cfg.padEnd(48), 'non-side rest:', out.join('  '));
}
