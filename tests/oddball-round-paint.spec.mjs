// Round paint (docs/design/oddball-dice-design.md, "Round paint"): with edge radius > 0 the rim strips and corner patches carry the numeral ink of the adjacent face, so a glyph that reaches an edge reads on across the round.
import { test, expect } from './helpers/app.mjs';

const SHAPES = ['d19~gem', 'd7', 'd11~gem'];

async function probe(app, id, radius) {
  return app.run(async (pd, a) => {
    pd.state.radius = a.radius; pd.state.numMark = 'none'; pd.state.numSize = 0.65; pd.state.shape = 'custom'; pd.state.notation = a.id; await pd.buildDice();
    const d = pd.dice[0], at = d.atlas, cell = at.cell, mask = at.mask.image, md = mask.getContext('2d').getImageData(0, 0, mask.width, mask.height).data;
    let geo = null; d.mesh.traverse(o => { if (o.geometry && o.geometry.attributes.cellB && !geo) geo = o.geometry; });
    const uv = geo.attributes.uv.array, n = uv.length / 2; let blank = 0, ink = 0, rimTris = 0;
    for (let k = 0; k < n; k++) { const u = uv[2 * k], v = uv[2 * k + 1]; if (Math.abs(u - 0.001) < 1e-6 && Math.abs(v - 0.999) < 1e-6) blank++; }
    // ink sampled at rim-vertex UVs: count mask hits among vertices whose uv lies outside every face polygon of its cell
    const inPoly = (poly, x, y) => { let sg = 0; for (let k = 0; k < poly.length; k++) { const p = poly[k], q = poly[(k + 1) % poly.length], c = (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]); if (c !== 0) { if (sg && Math.sign(c) !== sg) return false; sg = Math.sign(c); } } return true; };
    // ink in the cell just outside the face polygon (the painted reach): pixels more than 3 px outside every piece polygon, inside the grown clip
    let outsideInk = 0;
    for (const D of at.decals || []) for (const pc of D.pieces) { const col = pc.j % at.cols, row = Math.floor(pc.j / at.cols);
      for (let y = -cell / 2 + 1; y < cell / 2 - 1; y += 1) for (let x = -cell / 2 + 1; x < cell / 2 - 1; x += 1) { if (inPoly(pc.face, x, y) || !inPoly(pc.clip, x, y)) continue; const px = Math.round((col + 0.5) * cell + x), py = Math.round((row + 0.5) * cell + y); if (md[(py * mask.width + px) * 4] > 128) outsideInk++; } }
    return { n, blank, outsideInk, decals: (at.decals || []).length };
  }, { id, radius });
}

test('@quick round paint: rim strips and corner patches take atlas UVs (none blank), and decal ink reaches past the face polygon only when rounded', async ({ app }) => {
  test.setTimeout(280_000);
  await app.open({ query: 'oddball' });
  for (const id of SHAPES) {
    const r0 = await probe(app, id, 0), r1 = await probe(app, id, 0.04);
    expect(r0.blank, `${id}: radius 0 has no rim`).toBe(0);
    expect(r1.blank, `${id}: no blank rim UVs at radius .04`).toBe(0);
    expect(r1.n, `${id}: rim triangles exist`).toBeGreaterThan(r0.n);
    if (r1.decals) expect(r1.outsideInk, `${id}: ink past the face polygon over the round`).toBeGreaterThan(r0.outsideInk);
  }
});

test('@quick d3 with edge radius: no vertex flies off (cap and sphere-zone facets are near-coplanar)', async ({ app }) => {
  await app.open({ query: 'oddball' });
  const mx = await app.run(async pd => { let m = 0; for (const id of ['d3', 'd3~long']) { pd.state.radius = 0.08; pd.state.shape = 'custom'; pd.state.notation = id; await pd.buildDice(); pd.dice[0].mesh.traverse(o => { const a = o.geometry && o.geometry.attributes.cellB && o.geometry.attributes.position.array; if (a) for (let i = 0; i < a.length; i += 3) m = Math.max(m, Math.hypot(a[i], a[i + 1], a[i + 2])); }); } return m; });
  expect(mx).toBeLessThan(1.05);
});
