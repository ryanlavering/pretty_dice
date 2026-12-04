// d{N}~gum (Pass 5b): a sphere with N circular flats cut by the best packing of N circles; the sphere gaps between the flats are void (a rest there leans and is thrown again).
import { test, expect } from './helpers/app.mjs';

test('@quick gum dice: N round flats numbered 1..N, void sphere gaps, every numeral placed, read down', async ({ app }) => {
  test.setTimeout(240_000);
  await app.open({ query: 'oddball' });
  const res = await app.run(async () => {
    const O = await import('/src/oddball.js'), P = await import('/src/polyhedra.js'), G = await import('/src/oddball-gum.js'), out = {};
    for (const N of Object.keys(G.GUM_FLATS).map(Number)) {
      const id = `d${N}~gum`, sh = P.SHAPES[id]; if (!sh) { out[N] = { missing: true }; continue; }
      const v = sh.verts(), faces = P.hull(v), labs = sh.labelFaces(faces), pl = O.gumPlanes(N), items = O.antipodeItems(faces, labs);
      const numbered = faces.filter((f, i) => labs[i] != null), rad = numbered.map(f => Math.max(...f.pts.map(p => p.clone().sub(f.n.clone().multiplyScalar(f.d)).length())));
      let sep = 4; for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) sep = Math.min(sep, pl[i].n.angleTo(pl[j].n));
      out[N] = { N, nfaces: faces.length, numbered: numbered.length, labels: labs.filter(l => l != null).sort((a, b) => a - b), placed: items.reduce((a, it) => a + it.length, 0), minRad: Math.min(...rad), maxRad: Math.max(...rad),
        sepDeg: sep * 180 / Math.PI, flatDeg: Math.max(...pl.map(p => Math.acos(p.d))) * 180 / Math.PI, read: sh.read, family: sh.family, curved: sh.curved, desc: O.describeShape(P.SHAPES, id), listed: O.variantList(P.SHAPES, N, 0).map(x => x.id), voidFaces: faces.length - numbered.length,
        parse: window.__pd.parseNotation('3d' + N + '~gum', true), stable: O.stableFaces(v, faces).length };
    }
    return out;
  });
  const Ns = Object.keys(res).map(Number); expect(Ns).toEqual(expect.arrayContaining([5, 7, 9, 11, 13]));
  for (const N of Ns) {
    const r = res[N]; expect(r.missing, `d${N}`).toBeFalsy();
    expect(r.numbered, `d${N}: N flats`).toBe(N); expect(r.labels).toEqual(Array.from({ length: N }, (_, i) => i + 1)); expect(r.voidFaces, `d${N}: sphere gap faces exist`).toBeGreaterThan(0);
    expect(r.placed, `d${N}: every numeral placed on a flat`).toBe(N); expect(r.read).toBe('down'); expect(r.curved).toBe(true);
    expect(r.flatDeg, `d${N}: flats are circles smaller than half the packing separation (they do not overlap)`).toBeLessThanOrEqual(r.sepDeg / 2 + 0.01);
    expect(r.stable, `d${N}: the flats are stable rests`).toBeGreaterThanOrEqual(N); expect(r.listed).toContain(`d${N}~gum`);
    expect(r.desc).toContain('round flats'); expect(r.parse.error).toBeUndefined(); expect(r.parse.terms[0].variant).toBe('gum');
  }
  expect(res[5].sepDeg).toBeGreaterThan(89.9); expect(res[7].sepDeg).toBeGreaterThan(77.8); expect(res[9].sepDeg).toBeGreaterThan(70.4); expect(res[11].sepDeg).toBeGreaterThan(63.3); expect(res[13].sepDeg).toBeGreaterThan(56.5);   // Tammes optima 90, 77.87, 70.53, 63.43, 57.14
});

for (const id of ['d7~gum', 'd9~gum']) {
  test(`oddball ${id}: 4 seeded rolls settle with a label in 1..N`, async ({ app }) => {
    test.setTimeout(150_000);
    const N = parseInt(id.slice(1), 10);
    await app.open({ query: `oddball&shape=${encodeURIComponent(id)}`, seed: 7 });
    const rolls = await app.run(pd => { const out = []; for (let k = 0; k < 4; k++) { const r = pd.simRoll({ rerolls: 6 }); out.push({ settled: r.settled, leans: r.leans, label: r.dice[0] && r.dice[0].label }); } return out; });
    rolls.forEach((r, k) => { expect(r.settled, `${id} roll ${k}`).toBe(true); expect(r.leans).toBe(0); expect(Number.isInteger(r.label) && r.label >= 1 && r.label <= N, `${id} label ${r.label}`).toBe(true); });
  });
}
