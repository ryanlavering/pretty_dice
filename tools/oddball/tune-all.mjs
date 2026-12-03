// Offline tuner for the tuned truncated spheres: node tools/oddball/tune-all.mjs [--only 11,29] [--from 2 --to 120] [--out src/oddball-tuned.js]
// Writes src/oddball-tuned.js (packed dual points per N + stats). Deterministic. Not part of npm test.
import { tune, assess, pack, unpack, readTable, writeTable } from './tuned-model.mjs';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const only = opt('--only', null)?.split(',').map(Number);
const lo = +opt('--from', 2), hi = +opt('--to', 120), keep = args.includes('--keep');
/** N that get a tuned die: every N 2..120 without a native exact symmetric shape (even N 22..50 are trapezohedra or bipyramids, 24/30/48/60/120 Catalan, d100 is the percentile pair), plus odd N 9..25 as extra non-default variants (the sphere dice stay their default). */
export const NATIVE_EVEN = new Set([2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 38, 40, 42, 44, 46, 48, 50, 60, 100, 120]);
export const wanted = N => N % 2 ? N >= 9 : !NATIVE_EVEN.has(N);
const list = only || Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter(wanted);
let { table, meta } = keep ? await readTable() : { table: {}, meta: {} };
let total = 0;
for (const N of list) {
  const t = Date.now(); const r = tune(N, { iters: +opt('--iters', 200), target: +opt('--target', 0.015), S: Math.max(20000, 500 * N) });
  if (!r.planes) { console.log(`d${N} FAILED`); continue; }
  const q = unpack(pack(r.planes)), a = assess(q), ms = Date.now() - t; total += ms;
  table[N] = pack(r.planes); meta[N] = [Math.round(a.maxRel * 1000), Math.round(a.minInr * 1000), ms, 0, 0];
  console.log(`d${N} maxRel ${(a.maxRel * 100).toFixed(2)}% minInr ${a.minInr.toFixed(3)} iters ${r.iters} ${ms} ms`);
}
const bytes = writeTable(table, meta);
console.log(`wrote ${Object.keys(table).length} N, ${(bytes / 1024).toFixed(1)} KB, tune time ${(total / 1000).toFixed(1)} s`);
