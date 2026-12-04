// Solid export, slice 1 (docs/design/stl-3mf-export-design.md): watertight solid with numerals cut in as true relief, binary STL, print orientation.
import { test, expect } from './helpers/app.mjs';

const SHAPES = ['d6', 'd20', 'd7'];   // d7 = the default oddball (~barrel)
const build = async (app, shape, o = {}) => {
  await app.run(async (pd, [shape, radius]) => {
    const s = pd.state; s.shape = shape; s.radius = radius; s.panel = 0; s.numRaised = false; s.filigree = 'none'; s.numSize = .65; s.numRot = 0; s.d6Style = 'numbers'; s.sizeMm = null;
    await pd.buildDice();
  }, [shape, o.radius ?? 0]);
};
const planeVolume = app => app.run(pd => {   // independent body volume: sum of (1/3) * plane distance * face area, in object units
  const d = pd.dice[0]; let v = 0;
  for (const f of d.faces) { const P = f.idx.map(i => d.verts[i]); let ax = 0, ay = 0, az = 0;
    for (let k = 1; k < P.length - 1; k++) { const u = [P[k].x - P[0].x, P[k].y - P[0].y, P[k].z - P[0].z], w = [P[k + 1].x - P[0].x, P[k + 1].y - P[0].y, P[k + 1].z - P[0].z];
      ax += u[1] * w[2] - u[2] * w[1]; ay += u[2] * w[0] - u[0] * w[2]; az += u[0] * w[1] - u[1] * w[0]; }
    v += f.d * Math.hypot(ax, ay, az) / 2 / 3; }
  return v;
});

for (const shape of SHAPES) {
  test(`export ${shape}: watertight, body volume analytic, numerals cut, bbox = size_mm, STL parses`, async ({ shared: app }) => {
    await app.reset(1); await build(app, shape);
    const base = await planeVolume(app);
    const r = await app.run(pd => pd.exportSolid({ stl: true }));
    const s = r.stats;
    expect(s.watertight).toBe(true); expect(s.volume).toBeGreaterThan(0);
    // body volume = (size/restHeight)^3 * the independent plane-volume (radius 0: the hull is the plain polyhedron)
    expect(Math.abs(s.bodyVolume / (base * s.k ** 3) - 1)).toBeLessThan(.03);
    expect(s.cutVolume).toBeGreaterThan(0); expect(s.cutVolume / s.bodyVolume).toBeLessThan(.05); expect(s.volume).toBeCloseTo(s.bodyVolume - s.cutVolume, 0);
    expect(s.minZ).toBeCloseTo(0, 3);
    if (shape === 'd6') expect(s.dims.map(v => +v.toFixed(2))).toEqual([16, 16, 16]);   // default 16 mm face to face
    if (shape === 'd20') expect(s.dims[2]).toBeCloseTo(22, 1);                         // across flats, flat face down
    if (shape === 'd7') { expect(s.autoSize).toBe(true); expect(s.sizeMm).toBeGreaterThanOrEqual(16); expect(s.sizeMm).toBeLessThanOrEqual(50); }
    const u8 = Buffer.from(r.stl, 'base64'), n = u8.readUInt32LE(80);
    expect(u8.length).toBe(84 + n * 50); expect(n).toBe(s.triangles);
    let bad = 0; for (let t = 0; t < n; t++) for (let q = 0; q < 12; q++) if (!Number.isFinite(u8.readFloatLE(84 + t * 50 + q * 4))) bad++;
    expect(bad).toBe(0);
    expect(u8.subarray(0, 11).toString()).toBe('Pretty Dice');
  });
}

test('export: given size_mm sets the size; the design JSON carries it and old designs backfill', async ({ shared: app }) => {
  await app.reset(1); await build(app, 'd6');
  const r = await app.run(async pd => {
    const a = pd.designToJSON(); pd.state.sizeMm = 20; const b = pd.designToJSON(); const e = await pd.exportSolid({});
    await pd.loadDesign({ ...a, print: undefined }); const back = pd.state.sizeMm; await pd.loadDesign({ ...b }); return { a: a.print ?? null, b: b.print, dims: e.stats.dims, back, again: pd.state.sizeMm };
  });
  expect(r.a).toBeNull(); expect(r.b).toEqual({ size_mm: 20 }); expect(r.dims.map(v => +v.toFixed(1))).toEqual([20, 20, 20]); expect(r.back).toBeNull(); expect(r.again).toBe(20);
});

test('export d20: tip down has min z 0, one lowest point, the same volume as flat down; flat down has a flat bottom', async ({ shared: app }) => {
  await app.reset(1); await build(app, 'd20', { radius: .04 });
  const [flat, tip, tipFlat] = await app.run(async pd => [await pd.exportSolid({}), await pd.exportSolid({ orient: 'tip' }), await pd.exportSolid({ orient: 'tip', tipFlat: true })]);
  expect(flat.stats.bottomArea).toBeGreaterThan(50); expect(flat.stats.minZ).toBeCloseTo(0, 3);
  expect(tip.stats.minZ).toBeCloseTo(0, 3); expect(tip.stats.bottomArea).toBeLessThan(.01); expect(tip.stats.lowestVertexCount).toBeLessThanOrEqual(2);
  expect(Math.abs(tip.stats.volume / flat.stats.volume - 1)).toBeLessThan(.001);
  expect(tip.stats.orient).toBe('tip'); expect(tip.note).toMatch(/supports/);
  expect(tipFlat.stats.minZ).toBeCloseTo(0, 3); expect(tipFlat.stats.bottomArea).toBeGreaterThan(.3); expect(tipFlat.stats.bottomArea).toBeLessThan(2); expect(tipFlat.stats.volume).toBeLessThan(tip.stats.volume);
  expect(tipFlat.stats.tipFlatDia).toBeGreaterThan(.7); expect(tipFlat.stats.tipFlatDia).toBeLessThan(1.3);
});

test('export: numerals still cut with face panels on and a tuned look (no crash); depth is capped on small faces', async ({ shared: app }) => {
  await app.reset(1); await build(app, 'd20', { radius: .04 });
  const r = await app.run(async pd => { pd.state.panel = .1; await pd.buildDice(); return pd.exportSolid({ depth: 2 }); });
  expect(r.stats.watertight).toBe(true); expect(r.warnings.join(' ')).toMatch(/panels are not in this export/); expect(r.warnings.join(' ')).toMatch(/Depth was reduced/);
});
