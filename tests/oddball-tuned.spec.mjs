// Gem dice (docs/design/oddball-dice-design.md, "Tuned truncated spheres", renamed ~tuned -> ~gem in Pass 5b): N flat polygon faces from tuned planes, no void faces, variants `dN~gem`; plain dN means the gem only where its stored record passes the fairness setting (oddball-fairness.spec).
import { test, expect } from './helpers/app.mjs';

const MODEL_N = [11, 29, 37, 61, 97, 119];   // the resting model runs on these in the quick tier (every N would take a minute)

test('@quick tuned dice: every N in the table has N numbered faces 1..N, all stable, no void faces, default or ~gem wired', async ({ app }) => {
  test.setTimeout(240_000);
  await app.open({ query: 'oddball' });
  const res = await app.run(async () => {
    const O = await import('/src/oddball.js'), P = await import('/src/polyhedra.js'), T = await import('/src/oddball-tuned.js'), out = {};
    for (const N of Object.keys(T.TUNED).map(Number)) {
      const id = `d${N}~gem`, sh = P.SHAPES[id]; if (!sh) { out[N] = { missing: true }; continue; }
      const v = sh.verts(), R = Math.max(...v.map(x => x.length())); v.forEach(x => x.multiplyScalar(1 / R));
      const faces = P.hull(v), labs = P.assignLabels(faces, sh.labels), st = O.stableFaces(v, faces), inr = Math.min(...faces.map(f => f.d)), items = O.antipodeItems(faces, labs);
      const com = faces.reduce((a, f) => a, null);
      out[N] = { id, family: sh.family, faces: faces.length, labels: labs.filter(l => l != null).sort((a, b) => a - b), stable: st.length, read: sh.read, layout: sh.layout, inr, placed: items.reduce((a, it) => a + it.length, 0),
        parse: window.__pd.parseNotation(id, true).error || 'ok', parseTuned: window.__pd.parseNotation('d' + N + '~gem', true).error || 'ok', meta: O.tunedMeta(N), cal: T.TUNED_META[N][3], mapped: N >= 26 ? (P.SHAPES[`d${N}`] || {}).family : null,
        desc: O.describeShape(P.SHAPES, id), voids: faces.length - labs.filter(l => l != null).length };
    }
    return out;
  });
  const N0 = Object.keys(res).map(Number); expect(N0.length).toBeGreaterThan(40);
  for (const N of N0) {
    const r = res[N]; expect(r.missing, `d${N}`).toBeFalsy();
    expect(r.faces, `d${N}: N faces`).toBe(N); expect(r.voids, `d${N}: no void faces`).toBe(0);
    expect(r.labels, `d${N}: labels 1..N`).toEqual(Array.from({ length: N }, (_, i) => i + 1));
    expect(r.stable, `d${N}: every face is a stable rest`).toBe(N); expect(r.family).toBe('tuned'); expect(r.read).toBe('down'); expect(r.layout).toBe('edges');
    expect(r.placed, `d${N}: every numeral placed on a face`).toBe(N);
    expect(r.parse).toBe('ok'); expect(r.parseTuned, `d${N}~gem parses`).toBe('ok');
    expect(r.meta.maxRel, `d${N}: modelled deviation within the tuned tolerance (an engine-calibrated entry trades model flatness for engine fairness: 20%)`).toBeLessThan(r.cal > 0 ? 0.20 : 0.05); expect(r.inr, `d${N}: inradius`).toBeGreaterThan(N < 9 ? 0.5 : 0.6);
    expect(r.desc).toContain('tuned truncated sphere'); expect(r.desc).toContain('Approximate'); if (N >= 26) expect(r.mapped, `d${N} default stays the mapped carrier`).toBe('mapped');
  }
});

test('@quick tuned dice: the resting model on the stored planes keeps every face within 5% of 1/N', async () => {
  test.setTimeout(240_000);
  const M = await import('../tools/oddball/tuned-model.mjs'), { TUNED, TUNED_META } = await import('../src/oddball-tuned.js');
  for (const N of MODEL_N) {
    if (!TUNED[N]) continue;
    const a = M.assess(M.unpack(TUNED[N]), 150000);
    expect(a.ok, `d${N} all faces present`).toBe(true); expect(a.maxRel, `d${N} model max |p N - 1|`).toBeLessThan(TUNED_META[N][3] > 0 ? 0.20 : 0.05); expect(a.stuck).toBe(0); expect(a.minInr, `d${N} min face inradius / circumradius`).toBeGreaterThan(0.12);
  }
});

test('@quick tuned dice: grammar (default = the mapped carrier for N 26..120, ~gem is an approximate variant, errors list the variants)', async ({ shared: app }) => {
  await app.reset(1);
  const r = await app.run(pd => { const e = s => pd.parseNotation(s, true).error || null; return { def: e('d37'), tuned: e('d37~gem'), mapped: e('d37~mapped'), d11: e('d11~gem'), bad: e('d37~long'), badd11: e('d11~nope'), d30: e('d30~gem'), alias: e('d61~gem'), p: pd.parseNotation('2d37~mapped+3', true) }; });
  expect(r.def).toBeNull(); expect(r.tuned).toBeNull(); expect(r.mapped).toBeNull(); expect(r.d11).toBeNull(); expect(r.alias).toBeNull();
  expect(r.bad).toContain('d37 (default)'); expect(r.bad).toContain('d37~gem'); expect(r.bad).not.toContain('d37~tuned'); expect(r.badd11).toContain('d11~gem');
  expect(r.d30).toMatch(/no ~variants|not a variant/);
});

for (const id of ['d11~gem', 'd29~gem', 'd61~gem']) {
  test(`oddball ${id}: 6 seeded rolls settle with a label in 1..N and no void rest`, async ({ app }) => {
    test.setTimeout(120_000);
    const N = parseInt(id.slice(1), 10);
    await app.open({ query: `oddball&shape=${encodeURIComponent(id)}`, seed: 7 });
    const rolls = await app.run(pd => { const out = []; for (let k = 0; k < 6; k++) { const r = pd.simRoll({ rerolls: 6 }); out.push({ settled: r.settled, leans: r.leans, label: r.dice[0] && r.dice[0].label }); } return out; });
    rolls.forEach((r, k) => { expect(r.settled, `${id} roll ${k}`).toBe(true); expect(r.leans).toBe(0); expect(Number.isInteger(r.label) && r.label >= 1 && r.label <= N, `${id} label ${r.label}`).toBe(true); });
  });
}
