// Clip-safe numerals (docs/design/oddball-dice-design.md, "Clip-safe antipode numerals"): on every read-down shape each numeral's glyph box lies inside its face polygon and no two numerals on one face overlap.
import { test, expect } from './helpers/app.mjs';

const EDGE_STYLE_MARGIN = 0.24;   // inradii: sphere, ~long and prism numerals (the fixed edge layout) keep this much clear of every edge (was 0.16; 0.28 before the underline pass: the box of a 6 or 9 now also reserves its underline)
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

// ---- Numeral pass: ink centring, underline, filigree keep-out (docs/design/oddball-dice-design.md, "Numeral pass") ----
const FONT_KEYS = ['cinzel', 'metamorphous', 'uncial', 'inter', 'georgia', 'mono'];

/** Render numerals into a face atlas and measure the ink bbox of the mask in a face-local frame. */
async function inkCentres(app, { fonts, texts, layout, underline }) {
  return app.run(async (pd, a) => {
    const A = await import('/src/atlas.js'), out = [];
    for (const fk of a.fonts) { const F = A.FONTS[fk]; if (F.load) await document.fonts.load(F.load);
      for (const txt of a.texts) for (const rot of [0, 90, 180, 270]) {
        const edges = [[{ txt, ang: 90 - rot, x: 0.3, y: -0.2, size: 0.8 }]];
        const at = a.layout === 'edges' ? A.makeAtlas(1, [1], fk, 0, false, { layout: 'edges', edges, mark: a.underline ? 'underline' : 'none' }) : A.makeAtlas(1, [Number(txt)], fk, 0, false, { mark: a.underline ? 'underline' : 'none' });
        const c = at.mask.image, d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
        for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4] > 128) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        const tx = at.cell / 2 + (a.layout === 'edges' ? at.unit * 0.3 : 0), ty = at.cell / 2 + (a.layout === 'edges' ? at.unit * 0.2 : 0);
        // rot k: the numeral is turned k degrees, so its local frame is the axis-aligned frame turned back; with k a multiple of 90 the axis-aligned bbox is exact
        const dx = (x0 + x1 + 1) / 2 - tx, dy = (y0 + y1 + 1) / 2 - ty;
        out.push({ fk, txt, rot: a.layout === 'edges' ? rot : 0, dx, dy, w: x1 - x0 + 1, h: y1 - y0 + 1 }); if (a.layout !== 'edges') break; } } return out; }, { fonts, texts, layout, underline });
}

test('@quick numerals are centred on their glyph ink (not the font box): every font, digits 0-9 and a two-digit number, turned in quarter turns (edge layout) and upright (face-centre layout)', async ({ app }) => {
  test.setTimeout(240_000);
  await app.open({ query: 'oddball' });
  const texts = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '12', '88', '47'];
  for (const layout of ['edges', 'centre']) {
    const rows = await inkCentres(app, { fonts: FONT_KEYS, texts, layout, underline: false });
    expect(rows.length).toBeGreaterThan(70);
    for (const r of rows) { expect(Math.abs(r.dx), `${layout} ${r.fk} "${r.txt}" rot ${r.rot}: ink centre x off by ${r.dx}`).toBeLessThanOrEqual(1.6); expect(Math.abs(r.dy), `${layout} ${r.fk} "${r.txt}" rot ${r.rot}: ink centre y off by ${r.dy}`).toBeLessThanOrEqual(1.6); }
  }
});

test('@quick underline: ambiguous numbers (6 9 68 69 99 ...) get one below the ink without moving the ink centre; others never; off draws none', async ({ app }) => {
  test.setTimeout(240_000);
  await app.open({ query: 'oddball' });
  const amb = await app.run(async () => { const { isAmbiguous } = await import('/src/faceink.js'); const all = ['6', '9', '66', '68', '69', '86', '89', '96', '98', '99', '16', '19', '60', '90', '106'], none = ['0', '1', '2', '3', '4', '5', '7', '8', '10', '11', '12', '18', '20', '25', '80', '88', '27', '67', '49']; return { yes: all.filter(isAmbiguous).length === all.length, no: none.filter(isAmbiguous) }; });
  expect(amb.yes).toBe(true); expect(amb.no).toEqual([]);
  for (const layout of ['edges', 'centre']) {
    const off = await inkCentres(app, { fonts: ['cinzel', 'inter', 'georgia', 'uncial'], texts: ['6', '9', '66', '68', '99', '8', '12'], layout, underline: false });
    const on = await inkCentres(app, { fonts: ['cinzel', 'inter', 'georgia', 'uncial'], texts: ['6', '9', '66', '68', '99', '8', '12'], layout, underline: true });
    off.forEach((o, i) => { const u = on[i], ambig = ['6', '9', '66', '68', '99'].includes(o.txt);
      if (ambig) { const rot = o.rot, up = rot === 0 || rot === 180, H = up ? o.h : o.w, grow = up ? u.h - o.h : u.w - o.w; expect(grow, `${layout} ${o.fk} "${o.txt}" rot ${rot}: underline adds height`).toBeGreaterThan(H * 0.12); expect(grow, `${layout} ${o.fk} "${o.txt}": underline stays close to the glyph`).toBeLessThan(H * 0.4);
        const other = up ? u.w - o.w : u.h - o.h; expect(Math.abs(other), `${layout} ${o.fk} "${o.txt}": underline no wider than the ink`).toBeLessThan(H * 0.12); }
      else { expect(u.w, `${layout} ${o.fk} "${o.txt}" unchanged`).toBe(o.w); expect(u.h).toBe(o.h); } });
  }
});

test('@quick the underline lies below the ink in the numeral frame, inside the clip-safe box (6 and 9 on read-down shapes)', async ({ app }) => {
  test.setTimeout(240_000);
  await app.open({ query: 'oddball' });
  const r = await app.run(async () => {
    const O = await import('/src/oddball.js'), F = await import('/src/faceink.js'); const b6 = O.numBox('6', 1), b1 = O.numBox('1', 1), b66 = O.numBox('66', 1);
    return { hh6: b6.hh, hh1: b1.hh, hw66: b66.hw, hh66: b66.hh, need: F.UL_HALF_H + O.GLYPH_STROKE };
  });
  expect(r.hh6).toBeGreaterThanOrEqual(r.need - 1e-9); expect(r.hh6).toBeGreaterThan(r.hh1); expect(r.hh66).toBeCloseTo(r.hh6, 9);
});

test('@quick filigree keeps out of the numerals: the tight ink box (with the underline and a small pad) is untouched, the rest of the face still gets ornament', async ({ app }) => {
  test.setTimeout(240_000);
  await app.open({ query: 'oddball' });
  const res = await app.run(async () => {
    const A = await import('/src/atlas.js'), G = await import('/src/geometry.js'); await document.fonts.load(A.FONTS.cinzel.load);
    const out = {};
    for (const style of ['scroll', 'beads', 'deco']) {
      const mk = keepOn => { const at = A.makeAtlas(1, [1], 'cinzel', 0, false, { layout: 'edges', edges: [[{ txt: '69', ang: 90, x: 0.55, y: 0.1, size: 0.55 }, { txt: '6', ang: 40, x: -0.5, y: -0.45, size: 0.5 }]] });
        const before = at.mask.image.getContext('2d').getImageData(0, 0, at.cell, at.cell).data.slice(), D = at.unit, S = 1.0 * D, poly = [[-S, -S], [S, -S], [S, S], [-S, S]];
        G.drawFiligree(at, 0, 0, poly, S, 0.03 * S, style, 3, keepOn ? at.info[0].keep : []);
        return { at, before, after: at.mask.image.getContext('2d').getImageData(0, 0, at.cell, at.cell).data }; };
      const A1 = mk(true), A0 = mk(false), cell = A1.at.cell, keep = A1.at.info[0].keep; let inside = 0, insideFree = 0, outside = 0, big = 0;
      for (let y = 0; y < cell; y++) for (let x = 0; x < cell; x++) { const i = (y * cell + x) * 4, px = x + 0.5 - cell / 2, py = y + 0.5 - cell / 2;
        const isIn = keep.some(k => { const c = Math.cos(-k.rot), s = Math.sin(-k.rot), lx = (px - k.x) * c - (py - k.y) * s, ly = (px - k.x) * s + (py - k.y) * c; return lx > k.l + 1.5 && lx < k.r - 1.5 && ly > k.t + 1.5 && ly < k.b - 1.5; });
        const d1 = Math.abs(A1.after[i + 1] - A1.before[i + 1]), d0 = Math.abs(A0.after[i + 1] - A0.before[i + 1]);
        if (isIn) { if (d1 > 0) inside++; if (d0 > 0) insideFree++; } else if (d1 > 0) outside++; }
      big = keep.length; out[style] = { inside, insideFree, outside, keepN: big }; }
    return out;
  });
  for (const [style, r] of Object.entries(res)) { expect(r.keepN, style).toBe(2); expect(r.inside, `${style}: filigree drawn inside a numeral keep-out box`).toBe(0); expect(r.insideFree, `${style}: control: without the keep-out the filigree does reach the numerals`).toBeGreaterThan(0); expect(r.outside, `${style}: filigree still drawn elsewhere`).toBeGreaterThan(200); }
});
