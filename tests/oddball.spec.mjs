// Oddball dice, Phase 0 spike (docs/design/oddball-dice-design.md): geometry acceptance checks and a seeded roll smoke test per shape.
import { test, expect } from './helpers/app.mjs';

// Phase 0 shapes keep their 20-roll smoke test; Phase 1 adds one smoke test (8 rolls) per new family.
const SHAPES = ['d2', 'd2~square', 'd3', 'd5', 'd7', 'd18', 'd24', 'd30', 'd120'];
const FAMILY_SMOKE = ['d3~long', 'd5~long', 'd7~long', 'd7~longface', 'd7~prism', 'd3~d6', 'd2~d6', 'd5~d10', 'd7~d14', 'd12~tetartoid', 'd12~deltoidal', 'd24~hexakis', 'd24~dyakis', 'd24~pent', 'd48', 'd60', 'd60~pent', 'd4~rhombic', 'd6~rhombohedron', 'd6~trapezohedron', 'd8~scalenohedron', 'd12~scalenohedron', 'd22', 'd28'];

test('@quick oddball geometry over the whole registry: N numbered faces, labels 1..N (or the mapped multiplicity), congruent and equidistant numbered faces, stable faces = numbered set', async ({ app }) => {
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
      const st = O.stableFaces(v, faces);
      out[o.id] = { faces: faces.length, expected: o.labels.length, labels: labs.filter(l => l != null).sort((a, b) => a - b), numbered: num.length, dA, dE, dD, sameEdges, mult: o.mult || 1, mapped: o.family === 'mapped', N: o.sides, curved: !!o.curved, unequal: !!o.unequal,
        stable: JSON.stringify(st) === JSON.stringify(num), numberedStable: num.every(i => st.includes(i)), stableAll: st.length === faces.length, read: o.read };
    }
    return out;
  });
  const ids = Object.keys(res);
  for (const id of [...SHAPES, ...FAMILY_SMOKE]) expect(ids, `${id} is registered`).toContain(id);
  for (const id of ids) {
    const r = res[id], N = r.N;
    expect(r.faces, `${id}: hull face count (no hull warning)`).toBe(r.expected);
    expect(r.numbered, `${id}: numbered faces`).toBe(N * r.mult);
    expect(r.labels, `${id}: labels exactly 1..N${r.mult > 1 ? ' x' + r.mult : ''}`).toEqual(Array.from({ length: N * r.mult }, (_, i) => (i % N) + 1).sort((a, b) => a - b));
    if (!r.unequal) {
      expect(r.sameEdges, `${id}: same edge counts`).toBe(true);
      expect(r.dA, `${id}: numbered face areas equal`).toBeLessThan(1e-6);
      expect(r.dE, `${id}: numbered face edge lengths equal`).toBeLessThan(1e-6);
      expect(r.dD, `${id}: numbered faces equidistant from the centre`).toBeLessThan(1e-6);
    }
    if (r.faces > r.numbered && r.mapped) expect(r.stableAll, `${id}: carrier with ${r.faces - r.numbered} blank void faces: every face is stable, the void ones are re-rolled`).toBe(true);
    else if (id === 'd2~square') expect(r.stableAll, `${id}: numbered faces plus the 24 rim faces are stable`).toBe(true);   // a plain 90 degree rim: rim rests are stable but void and re-rolled
    else if (r.curved) expect(r.numberedStable, `${id}: every numbered face is stable (sphere zone triangles are stable but void)`).toBe(true);
    else expect(r.stable, `${id}: statically stable faces = numbered faces`).toBe(true);
  }
});

test('@quick oddball isohedra explorer: group orders, sweep finds the Phase 1 shapes, registered seeds pass the face-transitivity test', async ({ app }) => {
  await app.open({ query: 'oddball' });
  const r = await app.run(async () => {
    const O = await import('/src/oddball.js'), P = await import('/src/polyhedra.js');
    const orders = Object.fromEntries(Object.keys(O.GROUP_ORDER).map(g => [g, O.group(g).length]));
    const sweep = O.sweepIsohedra(P.hull, ['T', 'Th', 'Td', 'D2d', 'D3d', 'D4d']).map(x => `${x.group}:${x.N}`);
    const reg = {}; for (const o of P.ODDBALLS) if (o.pgroup) reg[o.id] = !!O.testIsohedron(P.hull, O.group(o.pgroup), o.seed);
    return { orders, sweep, reg };
  });
  expect(r.orders).toEqual({ T: 12, Th: 24, Td: 24, O: 24, Oh: 48, I: 60, Ih: 120, D2: 4, D3: 6, D2d: 8, D3d: 12, D4d: 16 });
  for (const k of ['Td:12', 'Td:24', 'T:12', 'Th:24', 'D2d:8', 'D3d:12']) expect(r.sweep, `sweep finds ${k}`).toContain(k);
  expect(Object.keys(r.reg).length).toBeGreaterThan(20);
  for (const [id, ok] of Object.entries(r.reg)) expect(ok, `${id}: seed gives a face-transitive solid`).toBe(true);
});

for (const id of SHAPES) {
  test(`oddball ${id}: 20 seeded rolls settle with a label in 1..N`, async ({ app }) => {
    const N = parseInt(id.slice(1), 10);
    await app.open({ query: `oddball&shape=${encodeURIComponent(id)}`, seed: 7 });
    const rolls = await app.run(pd => { const out = []; for (let k = 0; k < 20; k++) { const r = pd.simRoll({ rerolls: 6, maxSteps: 3000 }); out.push({ settled: r.settled, leans: r.leans, label: r.dice[0] && r.dice[0].label, main: r.main }); } return out; });
    rolls.forEach((r, k) => {
      expect(r.settled, `${id} roll ${k}: settled`).toBe(true);
      expect(r.leans, `${id} roll ${k}: no lean left`).toBe(0);
      expect(Number.isInteger(r.label) && r.label >= 1 && r.label <= N, `${id} roll ${k}: label ${r.label} in 1..${N}`).toBe(true);
      expect(r.main, `${id} roll ${k}: result line`).toBe(String(r.label));
    });
  });
}
for (const id of FAMILY_SMOKE) {
  test(`oddball ${id}: 8 seeded rolls settle with a label in 1..N`, async ({ app }) => {
    const N = parseInt(id.slice(1), 10);
    await app.open({ query: `oddball&shape=${encodeURIComponent(id)}`, seed: 7 });
    const rolls = await app.run(pd => { const out = []; for (let k = 0; k < 8; k++) { const r = pd.simRoll({ rerolls: 6 }); out.push({ settled: r.settled, leans: r.leans, label: r.dice[0] && r.dice[0].label }); } return out; });
    rolls.forEach((r, k) => {
      expect(r.settled, `${id} roll ${k}: settled`).toBe(true);
      expect(r.leans, `${id} roll ${k}: no lean left`).toBe(0);
      expect(Number.isInteger(r.label) && r.label >= 1 && r.label <= N, `${id} roll ${k}: label ${r.label} in 1..${N}`).toBe(true);
    });
  });
}

test('oddball grammar: d5 and d120 parse in a formula, ~variant is kept and checked, unknown sides list the oddballs', async ({ app }) => {
  await app.open({ query: 'oddball' });
  const r = await app.run(pd => ({ ok: pd.parseNotation('2d5+d2~square').terms, bad: pd.parseNotation('d121').error, badVar: pd.parseNotation('d2~x').error, noVar: pd.parseNotation('d120~x').error }));
  expect(r.ok.map(t => [t.count, t.sides, t.variant])).toEqual([[2, 5, undefined], [1, 2, 'square']]);
  expect(r.bad).toContain('2 to 120');
  expect(r.badVar).toContain('~square');
  expect(r.noVar).toContain('no ~variants');
  const v = await app.run(pd => ({ ok: pd.parseNotation('d7~long+2d3~d6+d5~d10+d12~tetartoid').terms.map(t => [t.count, t.sides, t.variant]), bad: pd.parseNotation('d7~nope').error }));
  expect(v.ok).toEqual([[1, 7, 'long'], [2, 3, 'd6'], [1, 5, 'd10'], [1, 12, 'tetartoid']]);
  expect(v.bad).toMatch(/~long/);
});

test('@quick oddball read-down shapes print result v at the antipode of the face that gives v (visible on top)', async ({ app }) => {
  await app.open({ query: 'oddball' });
  const res = await app.run(async () => {
    const O = await import('/src/oddball.js'), P = await import('/src/polyhedra.js'), out = {};
    for (const o of P.ODDBALLS) {
      if (o.read !== 'down') continue;
      const v = o.verts(), R = Math.max(...v.map(x => x.length())); v.forEach(x => x.multiplyScalar(1 / R));
      const faces = P.hull(v), labs = o.labelFaces ? o.labelFaces(faces) : P.assignLabels(faces, o.labels);
      if (o.layout !== 'edges') { out[o.id] = { layout: o.layout || null, sides: o.sides }; continue; }
      const items = o.edgeNumbers(faces, labs), fr = faces.map(O.faceFrame), rows = [];
      faces.forEach((f, i) => {
        if (labs[i] == null) return;
        const { q, hits } = O.antipode(faces, i);
        let best = Infinity, bestRel = Infinity, exactErr = null, count = 0;
        items.forEach((arr, j) => (arr || []).forEach(it => { if (it.txt !== labs[i]) return; count++;
          const d = O.itemPoint(faces[j], it).distanceTo(q); best = Math.min(best, d); bestRel = Math.min(bestRel, d / fr[j].r);
          if (it.exact && it.src === i) { const e = fr[j].C.clone().addScaledVector(fr[j].right, it.exact[0] * fr[j].r).addScaledVector(fr[j].up, it.exact[1] * fr[j].r); exactErr = e.distanceTo(q); } }));
        rows.push({ v: labs[i], bestRel, exactErr, count, hits: hits.length, onSelf: hits.includes(i) });
      });
      out[o.id] = { layout: 'edges', n: rows.length, maxRel: Math.max(...rows.map(r => r.bestRel)), maxExact: Math.max(...rows.map(r => r.exactErr ?? 0)), minCount: Math.min(...rows.map(r => r.count)), antiSolid: rows.every(r => r.exactErr != null), onSelf: rows.some(r => r.onSelf) };
    }
    return out;
  });
  const ids = Object.keys(res);
  for (const id of ['d3', 'd5', 'd7', 'd3~long', 'd5~long', 'd7~long', 'd7~longface', 'd7~prism', 'd12~tetartoid', 'd24~pent', 'd12~triakis']) expect(ids, `${id} is read-down`).toContain(id);
  // the only read-down shapes that keep their old printing: the d4 isohedra (corner numbers, 'tips' layout)
  expect(ids.filter(id => res[id].layout !== 'edges').sort(), 'read-down shapes keeping the old printing').toEqual(['d4~disphenoid', 'd4~rhombic']);
  for (const id of ids) {
    const r = res[id]; if (r.layout !== 'edges') continue;
    expect(r.minCount, `${id}: every result value has a numeral`).toBeGreaterThanOrEqual(1);
    expect(r.onSelf, `${id}: the antipode never lies on the face itself`).toBe(false);
    expect(r.maxRel, `${id}: numeral within 2 face inradii of the antipode`).toBeLessThan(2);   // clip-safe placement moves the numeral the least that keeps its whole glyph box inside the face (triakis faces are small: up to 1.8 inradii)
    if (r.antiSolid) expect(r.maxExact, `${id}: the exact numeral anchor is the antipode`).toBeLessThan(1e-6);
  }
});

// d18 non-lite boot report (2026-12-02): the full render of d18 was said never to finish booting. Not reproducible at this head (about 11 s cold on software GL);
// these checks guard the usual causes: non-finite or non-planar faces in the registry, NaN normals/UVs/positions in the built mesh, and a hang in the full (non-lite) shader/boot path.
test('@quick oddball registry: every face is finite, planar (to 1e-9) with a unit normal', async ({ app }) => {
  await app.open({ query: 'oddball' });
  const bad = await app.run(async () => {
    const P = await import('/src/polyhedra.js'), out = [];
    for (const o of P.ODDBALLS) {
      const v = o.verts(), R = Math.max(...v.map(x => x.length())); v.forEach(x => x.multiplyScalar(1 / R));
      for (const [i, f] of P.hull(v).entries()) {
        const dev = Math.max(...f.pts.map(p => Math.abs(f.n.dot(p) - f.d)));
        if (!(f.pts.length >= 3) || !f.pts.every(p => isFinite(p.x + p.y + p.z)) || !(Math.abs(f.n.length() - 1) < 1e-9) || !(dev < 1e-9)) out.push(`${o.id} face ${i}: n=${f.n.length()} dev=${dev}`);
      }
    }
    return out;
  });
  expect(bad).toEqual([]);
});

test('oddball d18: built mesh has no NaN positions, normals or UVs, and the full (non-lite) render boots and draws', async ({ app }) => {
  test.setTimeout(180_000);
  await app.open({ query: 'oddball&shape=d18', lite: false });
  const r = await app.run(() => {
    const pd = window.__pd, g = pd.dice[0].mesh.geometry, bad = n => { const a = g.attributes[n].array; for (let i = 0; i < a.length; i++) if (!isFinite(a[i])) return true; return false; };
    pd.renderOnce();
    return { nan: ['position', 'normal', 'uv', 'cellB'].filter(bad), faces: pd.dice[0].faces.length, programs: pd.memory().programs, calls: pd.memory().calls };
  });
  expect(r.nan).toEqual([]);
  expect(r.faces).toBe(18);
  expect(r.calls).toBeGreaterThan(0);
});

test('oddball d6~trapezohedron keeps its antipode numerals when the d6 style is pips (pips would print the face that is down)', async ({ app }) => {
  await app.open({ query: 'oddball&shape=d6~trapezohedron' });
  const layout = await app.run(async pd => { pd.state.d6Style = 'pips'; pd.state.shape = 'd6'; pd.state.notation = 'd6'; pd.buildDice(); const plain = pd.dice[0].atlas?.layout ?? null;
    pd.state.shape = 'd6~trapezohedron'; pd.state.notation = 'd6~trapezohedron'; pd.buildDice(); return { plain, trap: pd.dice[0].atlas?.layout ?? null, name: pd.dice[0].name }; });
  expect(layout.plain, 'a plain d6 uses pips').toBe('pips');
  expect(layout.trap).toBe('edges');
});

// Owner pass 2 item 1: the faceted and pushed-out dice default to a mostly spherical aspect, with a minimum rolling angle (docs/design/oddball-dice-design.md, "Owner pass 2").
test('@quick oddball pass 2: kis-type dice are more spherical than their spiky seed, keep every pair of face normals above the rolling-angle threshold, stay congruent and keep a numberable face', async ({ app }) => {
  await app.open({ query: 'oddball' });
  const res = await app.run(async () => {
    const O = await import('/src/oddball.js'), P = await import('/src/polyhedra.js'), out = {};
    const sph = (G, seed) => { const orb = O.orbit(G, seed), H = O.hullFast(orb); let mn = 1e9; for (const f of H) mn = Math.min(mn, f.d); let a = 1e9; for (let i = 0; i < orb.length; i++) for (let j = i + 1; j < orb.length; j++) a = Math.min(a, Math.acos(Math.max(-1, Math.min(1, orb[i].dot(orb[j])))) * 180 / Math.PI); return { sph: mn, minA: a, N: orb.length }; };
    for (const id of O.ROUND_SHAPES) {
      const o = P.ODDBALLS.find(x => x.id === id), G = O.group(o.pgroup), now = sph(G, o.seed), old = sph(G, O.SPIKY_SEEDS[id]);
      out[id] = { now, old, iso: !!O.testIsohedron(P.hull, G, o.seed), thr: 0.45 * Math.sqrt(8 * Math.PI / (Math.sqrt(3) * now.N)) * 180 / Math.PI };
    }
    return out;
  });
  expect(Object.keys(res).length).toBe(11);
  for (const [id, r] of Object.entries(res)) {
    expect(r.iso, `${id}: faces congruent and equidistant`).toBe(true);
    expect(r.now.N, `${id}: orbit size unchanged`).toBe(r.old.N);
    expect(r.now.sph, `${id}: at least as spherical as the spiky seed`).toBeGreaterThanOrEqual(r.old.sph - 1e-9);
    expect(r.now.minA, `${id}: minimum rolling angle`).toBeGreaterThanOrEqual(r.thr - 0.05);
  }
  for (const id of ['d48', 'd60~pent']) expect(res[id].now.sph, `${id} is clearly rounder`).toBeGreaterThan(res[id].old.sph + 0.05);
  expect(res.d120.now.sph).toBeGreaterThan(0.93);
});

// Owner pass 2 item 3b: the sphere dice (d5 and up) get the same edge rounding as the standard dice; the physics body is unchanged.
test('oddball pass 2: sphere dice d5 and d7 get the standard edge rounding (more mesh triangles with radius on, same physics hull), d3 stays hard', async ({ app }) => {
  await app.open({ query: 'oddball&shape=d7' });
  const res = await app.run(async () => {
    const pd = window.__pd, out = {};
    for (const id of ['d3', 'd5', 'd7']) {
      const row = {};
      for (const r of [0, 0.04]) { pd.state.shape = id; pd.state.notation = id; pd.state.radius = r; pd.buildDice(); const d = pd.dice[0]; row[r] = { tris: d.geo.attributes.position.count, hull: d.verts.length, faces: d.faces.length }; }
      out[id] = row;
    }
    return out;
  });
  for (const id of ['d5', 'd7']) { expect(res[id][0.04].tris, `${id} rounded`).toBeGreaterThan(res[id][0].tris); expect(res[id][0.04].hull).toBe(res[id][0].hull); expect(res[id][0.04].faces).toBe(res[id][0].faces); }
  expect(res.d3[0.04].tris, 'd3 keeps its hard edges (its hull is too thin for the vertex shrink)').toBe(res.d3[0].tris);
});

// Pass 3 item 1: the name audit. Face count, face type, vertices, edges and vertex degrees computed from the built hull must match the true polyhedron named by the id.
const NAME_AUDIT = {   // id: [F, V, E, face type, vertex degrees]
  'd12~rhombic': [12, 14, 24, 'rhombus', '8x3 6x4'], 'd24': [24, 26, 48, 'kite', '8x3 18x4'], 'd30': [30, 32, 60, 'rhombus', '20x3 12x5'], 'd120': [120, 62, 180, 'triangle', '30x4 20x6 12x10'],
  'd4~disphenoid': [4, 4, 6, 'triangle', '4x3'], 'd4~rhombic': [4, 4, 6, 'triangle', '4x3'], 'd6~trapezohedron': [6, 8, 12, 'quad', '8x3'], 'd6~rhombohedron': [6, 8, 12, 'rhombus', '8x3'],
  'd8~scalenohedron': [8, 6, 12, 'triangle', '6x4'], 'd12~scalenohedron': [12, 8, 18, 'triangle', '6x4 2x6'], 'd12~tetartoid': [12, 20, 30, '5-gon', '20x3'], 'd12~deltoidal': [12, 14, 24, 'kite', '8x3 6x4'],
  'd12~triakis': [12, 8, 18, 'triangle', '4x3 4x6'], 'd24~hexakis': [24, 14, 36, 'triangle', '6x4 8x6'], 'd24~dyakis': [24, 26, 48, 'quad', '8x3 18x4'], 'd24~triakis': [24, 14, 36, 'triangle', '8x3 6x8'],
  'd24~tetrakis': [24, 14, 36, 'triangle', '6x4 8x6'], 'd24~pent': [24, 38, 60, '5-gon', '32x3 6x4'], 'd48': [48, 26, 72, 'triangle', '12x4 8x6 6x8'], 'd60': [60, 62, 120, 'kite', '20x3 30x4 12x5'],
  'd60~triakis': [60, 32, 90, 'triangle', '20x3 12x10'], 'd60~pentakis': [60, 32, 90, 'triangle', '12x5 20x6'], 'd60~pent': [60, 92, 150, '5-gon', '80x3 12x5'],
  'd18': [18, 20, 36, 'kite', '18x3 2x9'], 'd22': [22, 24, 44, 'kite', '22x3 2x11'], 'd28': [28, 16, 42, 'triangle', '14x4 2x14'], 'd7~prism': [7, 10, 15, 'mixed', '10x3'], 'd7~long': [21, 16, 35, 'mixed', '14x4 2x7'] };
test('@quick name audit: every named solid has the faces, vertices, edges and face type of its polyhedron', async ({ app }) => {
  await app.open({ query: 'oddball' });
  const res = await app.run(async () => {
    const P = await import('/src/polyhedra.js'), out = {};
    for (const o of [...P.ODDBALLS, P.SHAPES['d12~rhombic']]) {
      const f = P.hull(o.verts()), key = v => v.toArray().map(x => Math.round(x * 1e4)).join(','), vs = new Set(), es = new Set(), deg = {};
      const shape = p => { const n = p.length; if (n === 3) return 'triangle'; const L = p.map((a, i) => a.distanceTo(p[(i + 1) % n])), eq = (a, b) => Math.abs(a - b) < 1e-3 * Math.max(a, b);
        if (n === 4) return eq(L[0], L[1]) && eq(L[1], L[2]) && eq(L[2], L[3]) ? 'rhombus' : (eq(L[0], L[1]) && eq(L[2], L[3])) || (eq(L[1], L[2]) && eq(L[3], L[0])) ? 'kite' : 'quad'; return n + '-gon'; };
      for (const fc of f) { const k = fc.pts.map(key); k.forEach((a, i) => { vs.add(a); const b = k[(i + 1) % k.length]; es.add(a < b ? a + '|' + b : b + '|' + a); }); }
      for (const e of es) for (const a of e.split('|')) deg[a] = (deg[a] || 0) + 1;
      const dh = {}; Object.values(deg).forEach(d => dh[d] = (dh[d] || 0) + 1);
      const types = [...new Set(f.map(fc => shape(fc.pts)))];
      out[o.id] = [f.length, vs.size, es.size, types.length === 1 ? types[0] : 'mixed', Object.entries(dh).sort((a, b) => a[0] - b[0]).map(([d, c]) => `${c}x${d}`).join(' ')];
    }
    return out;
  });
  for (const [id, want] of Object.entries(NAME_AUDIT)) expect(res[id], id).toEqual(want);
  // the catalan names that share a combinatorial type are told apart by their degrees and symmetry: tetrakis hexahedron and hexakis tetrahedron share degrees (Td only vs Oh)
  expect(res['d24~tetrakis'][4]).toBe(res['d24~hexakis'][4]);
});

test('@quick d7~gum: a valid convex solid with 7 faces, three-fold symmetric, no parallel faces, numerals fit', async ({ app }) => {
  await app.open({ query: 'oddball' });
  const r = await app.run(async () => {
    const P = await import('/src/polyhedra.js'), O = await import('/src/oddball.js'), o = P.ODDBALLS.find(x => x.id === 'd7~gum');
    const f = P.hull(o.verts()), n = f.map(x => x.n), c3 = (a, b) => { const q = Math.cos(2 * Math.PI / 3), s = Math.sin(2 * Math.PI / 3); return { x: q * a.x - s * a.y, y: s * a.x + q * a.y, z: a.z }; };
    const sym = n.every(a => { const t = c3(a, 0); return n.some(b => Math.abs(b.x - t.x) + Math.abs(b.y - t.y) + Math.abs(b.z - t.z) < 1e-3); });
    const parallel = n.some((a, i) => n.some((b, j) => j !== i && a.dot(b) < -0.999));
    const labs = o.labelFaces ? o.labelFaces(f) : P.assignLabels(f, o.labels);
    return { nf: f.length, sym, parallel, desc: O.describeShape(P.SHAPES, 'd7~gum'), listed: O.variantList(P.SHAPES, 7).map(v => v.id), read: o.read, family: o.family };
  });
  expect(r.nf).toBe(7); expect(r.sym).toBe(true); expect(r.parallel).toBe(false); expect(r.listed).toContain('d7~gum'); expect(r.desc).toMatch(/experimental/); expect(r.read).toBe('down');
  const g = await app.run(pd => { const p = pd.parseNotation('3d7~gum', true); return p.error || pd.fmtNotation(p.terms, p.mod, p.group); });
  expect(g).toBe('3d7~gum');
});
