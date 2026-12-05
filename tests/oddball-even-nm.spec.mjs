// Even-N ~barrel and ~long variants (owner request 2026-12-04): E side faces numbered 1..E once, caps void, rolls land on 1..E.
import { test, expect } from './helpers/app.mjs';

const EVENS = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24];

test('even N ~barrel and ~long: build, E numbered sides 1..E once, listed as variants, plain dE unchanged', async ({ app }) => {
  await app.open({ query: 'oddball' });
  const res = await app.run(async () => {
    const evens = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24];
    const O = await import('/src/oddball.js'), P = await import('/src/polyhedra.js'), out = {};
    for (const E of evens) for (const v of ['barrel', 'long']) {
      const id = 'd' + E + '~' + v, o = P.SHAPES[id]; if (!o) { out[id] = { missing: true }; continue; }
      const verts = o.verts(), R = Math.max(...verts.map(x => x.length())); verts.forEach(x => x.multiplyScalar(1 / R));
      const faces = P.hull(verts), labs = o.labelFaces(faces), nums = labs.filter(l => l != null).sort((a, b) => a - b);
      const items = o.edgeNumbers(faces, labs), sideIdx = labs.map((l, i) => l != null ? i : -1).filter(i => i >= 0);
      const printed = sideIdx.flatMap(i => (items[i] || []).map(t => +t.txt)).sort((a, b) => a - b);
      out[id] = { nums, printed, sidesFlat: sideIdx.every(i => Math.abs(faces[i].n.z) < 1e-6), generated: !!o.generated, label: o.label };
    }
    out.plain = evens.map(E => [E, P.SHAPES['d' + E] && P.SHAPES['d' + E].variantOf, (O.variantList(P.SHAPES, E).map(v => v.variant))]);
    return JSON.parse(JSON.stringify(out));
  });
  const want = E => Array.from({ length: E }, (_, i) => i + 1);
  for (const E of EVENS) for (const v of ['barrel', 'long']) {
    const r = res['d' + E + '~' + v];
    expect(r.missing, `d${E}~${v} registered`).toBeUndefined();
    expect(r.nums, `d${E}~${v}: labels 1..E once`).toEqual(want(E));
    expect(r.printed, `d${E}~${v}: each numeral printed once on a side face`).toEqual(want(E));
    expect(r.sidesFlat, `d${E}~${v}: numbered faces are the sides`).toBe(true);
    expect(r.generated).toBe(true);
  }
  for (const [E, variantOf, vs] of res.plain) { expect(variantOf || null, `plain d${E} is not a variant`).toBeNull(); expect(vs[0], `d${E} default first`).toBe(''); expect(vs).toEqual(expect.arrayContaining(['barrel', 'long'])); }
});

test('even N notation: d8~barrel, d8~long, 2d10~long parse to canonical text', async ({ app }) => {
  await app.open({ query: 'oddball' });
  const r = await app.run(pd => { const f = s => { const x = pd.parseNotation(s, true); return x.error ? 'ERR ' + x.error : pd.fmtNotation(x.terms, x.mod, x.group); }; return { a: f('d8~barrel'), b: f('d8~long'), c: f('2d10~long'), d: f('d8'), e: f('3d24~barrel') }; });
  expect(r.a).toBe('1d8~barrel'); expect(r.b).toBe('1d8~long'); expect(r.c).toBe('2d10~long'); expect(r.d).toBe('1d8'); expect(r.e).toBe('3d24~barrel');
});

for (const E of EVENS) for (const v of ['barrel', 'long']) {
  test(`d${E}~${v} rolls 30 throws into 1..${E}`, async ({ app }) => {
    test.setTimeout(240000);
    await app.open({ query: `oddball&shape=d${E}~${v}`, seed: 7 });
    const rolls = await app.run(pd => { const out = []; for (let k = 0; k < 30; k++) { const r = pd.simRoll({ rerolls: 6, maxSteps: 3000 }); out.push({ settled: r.settled, leans: r.leans, label: r.dice[0] && r.dice[0].label }); } return out; });
    for (const r of rolls) { expect(r.settled).toBe(true); expect(+r.label).toBeGreaterThanOrEqual(1); expect(+r.label).toBeLessThanOrEqual(E); }
    expect(rolls.filter(r => r.leans).length / rolls.length, 'void-rest rate').toBeLessThan(0.05);
  });
}
