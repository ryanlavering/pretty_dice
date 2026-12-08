// Spin variety: omega and tilt drawn per throw so the time to rest runs from a quick fizzle (~1 s) to a long spin (~8 s), typical 4-5 s; also how far it walks.
import { run } from './sim.mjs';
const N = +process.argv[2] || 400, base = { a: .45, h: 1, p: .8, tip: .01, damp: .1 };
let s = 12345; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(6.283185 * rnd());
const res = [];
for (let i = 0; i < N; i++) { const omega = Math.min(105, Math.max(6, 62 * Math.exp(.6 * gauss()))), tilt = .04 + .4 * Math.pow(rnd(), 1.5);
  res.push({ omega, tilt, ...run({ omega, tilt, seed: 7000 + i * 13, ...base }) }); }
const ts = res.map(r => r.t).sort((a, b) => a - b), q = f => ts[Math.floor(f * (N - 1))].toFixed(1);
const side = res.filter(r => r.flat > .97), f = new Map(); side.forEach(r => f.set(r.face, (f.get(r.face) || 0) + 1));
const fs = [...f.entries()].sort((a, b) => a[0] - b[0]).map(e => e[1]), mean = side.length / 4, chi = fs.reduce((a, c) => a + (c - mean) ** 2 / mean, 0);
const tr = res.map(r => r.maxTravel).sort((a, b) => a - b), trq = f => tr[Math.floor(f * (N - 1))].toFixed(2);
console.log('throws', N, 'on a side', side.length, 'time p5/p25/med/p75/p95/max', q(.05), q(.25), q(.5), q(.75), q(.95), q(1), 'faces', fs.join('/'), 'chi2', chi.toFixed(1), 'travel med/p90/max', trq(.5), trq(.9), trq(1));
const bucket = [[0, 2], [2, 4], [4, 6], [6, 8], [8, 99]].map(([a, b]) => `${a}-${b}s:${res.filter(r => r.t >= a && r.t < b).length}`); console.log(bucket.join('  '));
