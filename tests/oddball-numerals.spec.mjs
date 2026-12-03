// Clip-safe numerals (docs/design/oddball-dice-design.md, "Clip-safe antipode numerals"): on every read-down shape each numeral's glyph box lies inside its face polygon and no two numerals on one face overlap.
import { test, expect } from './helpers/app.mjs';

const EDGE_STYLE_MARGIN = 0.28;   // inradii: sphere, ~long and prism numerals (the fixed edge layout) keep this much clear of every edge (was 0.16)
const MARGIN = 0.02;   // inradii the glyph box (with stroke) must keep from every face edge; the placer itself keeps NUM_MARGIN (0.1)

async function measure(app) {
  return app.run(async () => {
    const O = await import('/src/oddball.js'), P = await import('/src/polyhedra.js'), out = {};
    for (const o of P.ODDBALLS) {
      if (o.read !== 'down' || o.layout !== 'edges') continue;
      const v = o.verts(), R = Math.max(...v.map(x => x.length())); v.forEach(x => x.multiplyScalar(1 / R));
      const faces = P.hull(v), labs = o.labelFaces ? o.labelFaces(faces) : P.assignLabels(faces, o.labels), items = o.edgeNumbers(faces, labs), fr = faces.map(O.faceFrame);
      let minSlack = Infinity, overlaps = 0, outside = 0, n = 0; const sizes = [];
      items.forEach((arr, j) => { const F = fr[j], f = faces[j], P0 = f.pts, m = P0.length;
        const edges = P0.map((a, k) => { const b = P0[(k + 1) % m], oo = b.clone().sub(a).cross(f.n).normalize(); return [oo.dot(F.right), oo.dot(F.up), -F.C.clone().sub(a).dot(oo) / F.r]; });
        const boxes = (arr || []).map(it => { const [x, y] = O.itemXY(it), size = it.size ?? O.ITEM_CAP, b = O.numBox(it.txt, size); sizes.push(size); return { x, y, hw: b.hw, hh: b.hh, ang: it.ang }; });
        boxes.forEach(b => { n++; let bad = false; for (const [cx, cy] of O.boxCorners(b)) for (const [ox, oy, dist] of edges) { const slack = dist - (cx * ox + cy * oy); minSlack = Math.min(minSlack, slack); if (slack < 0.02) bad = true; } if (bad) outside++; });
        for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) if (O.boxesOverlap(boxes[a], boxes[b])) overlaps++; });
      sizes.sort((a, b) => a - b); out[o.id] = { n, outside, overlaps, minSlack, edgeStyle: items.some(arr => (arr || []).some(it => it.size === undefined)), minSize: sizes[0], medSize: sizes[sizes.length >> 1] };
    }
    return out;
  });
}

test('@quick every numeral on every read-down shape lies inside its face polygon (margin for the stroke) and numerals on a face do not overlap', async ({ app }) => {
  test.setTimeout(240_000);
  await app.open({ query: 'oddball' });
  const res = await measure(app), ids = Object.keys(res);
  expect(ids.length).toBeGreaterThan(40);
  for (const id of ['d24~pent', 'd12~triakis', 'd8~scalenohedron', 'd24~hexakis', 'd7', 'd7~long', 'd7~longface', 'd3~longface']) expect(ids, id).toContain(id);
  const rows = ids.map(id => `${id}: n=${res[id].n} outside=${res[id].outside} overlaps=${res[id].overlaps} minSlack=${res[id].minSlack.toFixed(3)} size min/med=${res[id].minSize.toFixed(2)}/${res[id].medSize.toFixed(2)}`);
  console.log(rows.join('\n'));
  for (const id of ids) { expect(res[id].outside, `${id}: numerals clipped by a face edge`).toBe(0); expect(res[id].overlaps, `${id}: overlapping numerals`).toBe(0); expect(res[id].minSlack, `${id}: slack`).toBeGreaterThanOrEqual(MARGIN - 1e-6);
    if (res[id].edgeStyle) expect(res[id].minSlack, `${id}: sphere / long edge numerals keep a visible margin (owner pass 1: heads bumped on the edges)`).toBeGreaterThanOrEqual(EDGE_STYLE_MARGIN); }
});
