// Oddball dice, Phase 0 spike (docs/design/oddball-dice-design.md): geometry acceptance checks and a seeded roll smoke test per shape.
import { test, expect } from './helpers/app.mjs';

const SHAPES = ['d2', 'd2~square', 'd3', 'd5', 'd7', 'd18', 'd24', 'd30', 'd120'];

test('@quick oddball geometry: N numbered congruent faces, labels 1..N, stable faces = numbered faces', async ({ app }) => {
  await app.open({ query: 'oddball' });
  const res = await app.run(async () => {
    const O = await import('/src/oddball.js'), P = await import('/src/polyhedra.js'), out = {};
    const sig = f => {   // area and sorted edge lengths
      let a = 0; const p = f.pts, e = [];
      for (let k = 0; k < p.length; k++) { const q = p[(k + 1) % p.length]; e.push(p[k].distanceTo(q)); if (k > 0 && k < p.length - 1) a += new p[0].constructor().subVectors(p[k], p[0]).cross(new p[0].constructor().subVectors(p[k + 1], p[0])).length() / 2; }
      return { a, e: e.sort((x, y) => x - y) };
    };
    for (const o of P.ODDBALLS) {
      const v = o.verts(), R = Math.max(...v.map(x => x.length())); v.forEach(x => x.multiplyScalar(1 / R));
      const faces = P.hull(v), labs = o.labelFaces ? o.labelFaces(faces) : P.assignLabels(faces, o.labels);
      const num = labs.map((l, i) => l == null ? -1 : i).filter(i => i >= 0), sigs = num.map(i => sig(faces[i]));
      const dA = Math.max(...sigs.map(s => Math.abs(s.a - sigs[0].a))), dE = Math.max(...sigs.map(s => Math.max(...s.e.map((x, k) => Math.abs(x - sigs[0].e[k])))), 0);
      const dD = Math.max(...num.map(i => Math.abs(faces[i].d - faces[num[0]].d))), sameEdges = sigs.every(s => s.e.length === sigs[0].e.length);
      out[o.id] = { faces: faces.length, expected: o.labels.length, labels: labs.filter(l => l != null).sort((a, b) => a - b), numbered: num.length, dA, dE, dD, sameEdges,
        stable: JSON.stringify(O.stableFaces(v, faces)) === JSON.stringify(num), stableAll: O.stableFaces(v, faces).length === faces.length };
    }
    return out;
  });
  for (const id of SHAPES) {
    const r = res[id], N = parseInt(id.slice(1), 10);
    expect(r, id).toBeTruthy();
    expect(r.faces, `${id}: hull face count (no hull warning)`).toBe(r.expected);
    expect(r.numbered, `${id}: numbered faces`).toBe(N);
    expect(r.labels, `${id}: labels exactly 1..N`).toEqual(Array.from({ length: N }, (_, i) => i + 1));
    expect(r.sameEdges, `${id}: same edge counts`).toBe(true);
    expect(r.dA, `${id}: numbered face areas equal`).toBeLessThan(1e-6);
    expect(r.dE, `${id}: numbered face edge lengths equal`).toBeLessThan(1e-6);
    expect(r.dD, `${id}: numbered faces equidistant from the centre`).toBeLessThan(1e-6);
    if (id === 'd2~square') {   // a plain 90 degree rim: the rim faces are flat walls, so they are statically stable (rim rests) but void: stable = numbered + rim, rolls on the rim are re-rolled
      expect(r.stableAll, `${id}: numbered faces plus the 24 rim faces are stable`).toBe(true);
    } else expect(r.stable, `${id}: statically stable faces = numbered faces`).toBe(true);
  }
});

for (const id of SHAPES) {
  test(`oddball ${id}: 20 seeded rolls settle with a label in 1..N`, async ({ app }) => {
    const N = parseInt(id.slice(1), 10);
    await app.open({ query: `oddball&shape=${encodeURIComponent(id)}`, seed: 7 });
    const rolls = await app.run(pd => { const out = []; for (let k = 0; k < 20; k++) { const r = pd.simRoll({ rerolls: 6 }); out.push({ settled: r.settled, leans: r.leans, label: r.dice[0] && r.dice[0].label, main: r.main }); } return out; });
    rolls.forEach((r, k) => {
      expect(r.settled, `${id} roll ${k}: settled`).toBe(true);
      expect(r.leans, `${id} roll ${k}: no lean left`).toBe(0);
      expect(Number.isInteger(r.label) && r.label >= 1 && r.label <= N, `${id} roll ${k}: label ${r.label} in 1..${N}`).toBe(true);
      expect(r.main, `${id} roll ${k}: result line`).toBe(String(r.label));
    });
  });
}

test('oddball grammar: d5 and d120 parse in a formula, ~variant is kept and checked, unknown sides list the oddballs', async ({ app }) => {
  await app.open({ query: 'oddball' });
  const r = await app.run(pd => ({ ok: pd.parseNotation('2d5+d2~square').terms, bad: pd.parseNotation('d9').error, badVar: pd.parseNotation('d2~x').error, noVar: pd.parseNotation('d120~x').error }));
  expect(r.ok.map(t => [t.count, t.sides, t.variant])).toEqual([[2, 5, undefined], [1, 2, 'square']]);
  expect(r.bad).toContain('d120');
  expect(r.badVar).toContain('~square');
  expect(r.noVar).toContain('no ~variants');
});
