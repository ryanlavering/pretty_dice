// Best packing of N equal circles on the sphere (Tammes problem) by multi-start energy descent with a rising exponent, then a max-min polish.
// Usage: node tools/oddball/tammes.mjs 5 7 9 11 13   (prints the minimum angular separation in degrees; the known optima: 5 90, 7 77.87, 9 70.53, 11 63.43, 13 57.14)
export function tammes(N, { starts = 60, seed = 7 } = {}) {
  let rng = seed; const R = () => (rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0) / 4294967296;
  const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
  const minSep = P => { let m = 4; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const d = P[i][0] * P[j][0] + P[i][1] * P[j][1] + P[i][2] * P[j][2]; m = Math.min(m, Math.acos(Math.max(-1, Math.min(1, d)))); } return m; };
  let best = null;
  for (let s = 0; s < starts; s++) {
    let P = Array.from({ length: N }, () => norm([R() - .5, R() - .5, R() - .5]));
    for (let pw = 4; pw <= 256; pw *= 1.4) for (let it = 0; it < 150; it++) {
      const G = P.map(() => [0, 0, 0]);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { if (i === j) continue; const d = [P[i][0] - P[j][0], P[i][1] - P[j][1], P[i][2] - P[j][2]], r2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2], w = Math.pow(r2 / 1, -(pw + 2) / 2) ; for (let k = 0; k < 3; k++) G[i][k] += w * d[k]; }
      const gm = Math.max(...G.map(g => Math.hypot(...g))) || 1, st = 0.08 / Math.sqrt(N) / (1 + pw / 30);   // largest step is st radians
      P = P.map((p, i) => { const g = G[i], dot = g[0] * p[0] + g[1] * p[1] + g[2] * p[2]; return norm(p.map((x, k) => x + st * (g[k] - dot * p[k]) / gm)); });
    }
    let m = minSep(P);
    for (let st = 0.03; st > 2e-7; st *= 0.85) for (let it = 0; it < 300; it++) { const i = Math.floor(R() * N), Q = P.map(p => p.slice()); Q[i] = norm(Q[i].map(x => x + st * (R() - .5))); const m2 = minSep(Q); if (m2 >= m) { P = Q; m = m2; } }
    if (!best || m > best.m) best = { P, m };
  }
  return { dirs: best.P, sepDeg: best.m * 180 / Math.PI };
}
if (process.argv[1] && process.argv[1].endsWith('tammes.mjs')) for (const N of process.argv.slice(2).map(Number)) { const t0 = Date.now(), r = tammes(N); console.log(`N=${N} min separation ${r.sepDeg.toFixed(3)} deg (${Date.now() - t0} ms)`); }
