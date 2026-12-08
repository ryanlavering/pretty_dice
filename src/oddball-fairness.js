// Fairness of approximated oddball dice (docs/design/oddball-dice-design.md, "Pass 5b"): stored measurements, the total-variation bound and the threshold rule. Pure logic, no imports.
// FAIR_RECORDS is written by tools/oddball/fair-record.mjs: key "kind:N" -> [chi2, samples, engine version]. Kinds: gem (tuned polygon sphere), gum (round flats), prism (d7 pentagonal prism).
// Measured as in tools/oddball/fairness.mjs --dice 1: one die per throw, leaning and void rests thrown again, N-1 degrees of freedom.
export const FAIR_RECORDS = {
  "gem:7":[12.5,30000,"e5"],
  "gem:9":[61.6,30000,"e5"],
  "gem:11":[68.6,30000,"e5"],
  "gem:13":[99.2,30000,"e5"],
  "gem:15":[57.1,30000,"e5"],
  "gem:17":[27.8,30000,"e5"],
  "gem:19":[42.3,30000,"e5"],
  "gem:21":[38,30000,"e5"],
  "gem:23":[39.2,30000,"e5"],
  "gem:25":[59.1,30000,"e5"],
  "gem:27":[99.5,30000,"e5"],
  "gem:29":[76.3,30000,"e5"],
  "gem:31":[100,30000,"e5"],
  "gem:33":[75.3,30000,"e5"],
  "gem:35":[57.8,30000,"e5"],
  "gum:5":[2,11858,"e5"],
  "gum:7":[37.6,11838,"e5"],
  "gum:9":[19.6,11957,"e5"],
  "gum:11":[105.6,11966,"e5"],
  "gum:13":[22.1,11873,"e5"],
  "prism:7":[22.5,30000,"e5"]
};
export const FAIR_DEFAULT = 96;   // percent: the default of the "Approx. dice at least X% fair" setting
export const FAIR_CONF = 0.95;    // one-sided confidence level of the total-variation upper bound
/* regularized lower incomplete gamma P(a, x) (series for x < a + 1, Lentz continued fraction otherwise) */
const lgam = z => { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5]; let y = z, t = z + 5.5; t -= (z + 0.5) * Math.log(t); let s = 1.000000000190015; for (const k of c) s += k / ++y; return -t + Math.log(2.5066282746310005 * s / z); };
export function gammaP(a, x) {
  if (x <= 0) return 0;
  if (x < a + 1) { let sum = 1 / a, term = sum; for (let n = 1; n < 500; n++) { term *= x / (a + n); sum += term; if (Math.abs(term) < Math.abs(sum) * 1e-14) break; } return sum * Math.exp(-x + a * Math.log(x) - lgam(a)); }
  let b = x + 1 - a, c = 1e300, d = 1 / b, h = d;
  for (let i = 1; i < 500; i++) { const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300; c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-14) break; }
  return 1 - Math.exp(-x + a * Math.log(x) - lgam(a)) * h;
}
/** CDF of the non-central chi-square (k degrees of freedom, non-centrality lambda) at x: a Poisson mixture of central chi-squares. */
export function ncChi2Cdf(x, k, lambda) {
  if (lambda <= 0) return gammaP(k / 2, x / 2);
  const m = lambda / 2; let sum = 0;
  const j0 = Math.floor(m); let wj = Math.exp(-m + j0 * Math.log(m) - lgam(j0 + 1));   // start at the mode so large lambda does not underflow
  sum = wj * gammaP(k / 2 + j0, x / 2);
  let wu = wj; for (let j = j0 + 1; j < j0 + 2000; j++) { wu *= m / j; if (wu < 1e-16) break; sum += wu * gammaP(k / 2 + j, x / 2); }
  let wd = wj; for (let j = j0 - 1; j >= 0; j--) { wd *= (j + 1) / m; if (wd < 1e-16) break; sum += wd * gammaP(k / 2 + j, x / 2); }
  return sum;
}
/** Upper confidence bound (level FAIR_CONF, one-sided) on the total variation distance from uniform of a die with N faces, from the Pearson statistic chi2 of `n` throws.
 *  chi2 is non-central with k = N-1 and lambda = n * sum_i N (p_i - 1/N)^2, and TV = half the L1 distance <= half sqrt(N sum (p_i - 1/N)^2) (Cauchy-Schwarz: conservative, exact only when the unfairness is spread evenly). */
export function tvUpperBound(chi2_, n, N, conf = FAIR_CONF) {
  const k = N - 1, alpha = 1 - conf; if (!(n > 0) || k < 1) return 1;
  const chi2 = Math.max(chi2_, k);   // a count that happens to be flatter than expected (chi2 below its mean k) earns no credit: it is treated as chi2 = k
  if (ncChi2Cdf(chi2, k, 0) < alpha) return 0;
  let lo = 0, hi = Math.max(10, chi2 * 4 + 50); while (ncChi2Cdf(chi2, k, hi) > alpha && hi < 1e7) hi *= 2;
  for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; if (ncChi2Cdf(chi2, k, mid) > alpha) lo = mid; else hi = mid; }
  return Math.min(1, 0.5 * Math.sqrt(hi / n));
}
export const recordKey = (kind, N) => kind + ':' + N;
export const getRecord = (kind, N, table = FAIR_RECORDS) => { const r = table[recordKey(kind, N)]; return r ? { chi2: r[0], n: r[1], engine: r[2] } : null; };
/** Fairness percentage of a stored record: 100 * (1 - TV upper bound), or null when the die has no record. */
export function fairPct(kind, N, table = FAIR_RECORDS) { const r = getRecord(kind, N, table); if (!r) return null; return 100 * (1 - tvUpperBound(r.chi2, r.n, N)); }
/** Does an approximated die pass the threshold (percent)? No record counts as not passing, except at threshold 0 (everything shown). */
export const passesFair = (kind, N, threshold, table = FAIR_RECORDS) => { if (!(threshold > 0)) return true; const p = fairPct(kind, N, table); return p != null && p >= threshold; };
/** Kind of record an oddball registry entry carries, or null for the exact dice (symmetric solids, barrels, long dice, mapped carriers). */
export const fairKind = o => o && (o.gum ? 'gum' : o.gem ? 'gem' : o.prismKind ? 'prism' : null);
export const fairText = (kind, N, table = FAIR_RECORDS) => { const p = fairPct(kind, N, table); return p == null ? 'experimental, unrated' : (p >= 99.95 ? '100' : p.toFixed(1)) + '% fair'; };
