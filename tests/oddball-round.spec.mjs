// Roundness slider (docs/design/oddball-dice-design.md, "Owner pass 5a"): at both ends and the middle of each shape's range the numerals stay inside their faces, the closest face pair stays above the rolling-angle threshold, N and the face count hold, and a roll lands on a numbered face.
import { test, expect } from './helpers/app.mjs';

const RANGE = { 'd120': 89, 'd60': 88, 'd48': 85, 'd60~pent': 91, 'd24~triakis': 74, 'd24~pent': 74, 'd60~triakis': 0, 'd60~pentakis': 0 };
const NONE = ['d12~triakis', 'd24~hexakis', 'd24~tetrakis'];
const idAt = (base, pct) => pct >= 100 ? base : base.includes('~') ? `${base}=${pct}` : `${base}~round=${pct}`;

test('@quick roundness: numerals inside faces, rolling angle and face count hold at both ends and mid-range', async ({ app }) => {
  test.setTimeout(240_000);
  await app.open({ query: 'oddball' });
  const res = await app.run(async (pd, RANGE) => {
    const O = await import('/src/oddball.js'), P = await import('/src/polyhedra.js'), out = [];
    const idAt = (base, pct) => pct >= 100 ? base : base.includes('~') ? `${base}=${pct}` : `${base}~round=${pct}`;
    for (const [base, lo] of Object.entries(RANGE)) for (const pct of [lo, Math.round((lo + 100) / 2), 99]) {
      const id = idAt(base, pct); if (pct < 100) P.registerRound(id); const o = P.SHAPES[id], v = o.verts(), R = Math.max(...v.map(x => x.length())); v.forEach(x => x.multiplyScalar(1 / R));
      const faces = P.hull(v), labs = o.labelFaces ? o.labelFaces(faces) : P.assignLabels(faces, o.labels), items = o.edgeNumbers ? o.edgeNumbers(faces, labs) : null, N = o.sides;
      let minAng = 1e9; for (let a = 0; a < faces.length; a++) for (let b = a + 1; b < faces.length; b++) minAng = Math.min(minAng, Math.acos(Math.max(-1, Math.min(1, faces[a].n.dot(faces[b].n)))) * 180 / Math.PI);
      const thr = 0.45 * Math.sqrt(8 * Math.PI / (Math.sqrt(3) * N)) * 180 / Math.PI; let minSlack = 1e9;
      if (o.read === 'down' && o.layout === 'edges' && items) { const fr = faces.map(O.faceFrame);
        items.forEach((arr, j) => { const F = fr[j], f = faces[j], P0 = f.pts, m = P0.length, edges = P0.map((a, k) => { const b = P0[(k + 1) % m], oo = b.clone().sub(a).cross(f.n).normalize(); return [oo.dot(F.right), oo.dot(F.up), -F.C.clone().sub(a).dot(oo) / F.r]; });
          (arr || []).forEach(it => { const [x, y] = O.itemXY(it), b = O.numBox(it.txt, it.size ?? O.ITEM_CAP); for (const [cx, cy] of O.boxCorners({ x, y, hw: b.hw, hh: b.hh, ang: it.ang })) for (const [ox, oy, d] of edges) minSlack = Math.min(minSlack, d - (cx * ox + cy * oy)); }); }); }
      out.push({ id, N, nf: faces.length, minAng, thr, minSlack: minSlack === 1e9 ? null : minSlack });
    }
    return out;
  }, RANGE);
  expect(res.length).toBe(24);
  for (const r of res) { expect(r.nf, r.id).toBe(r.N); expect(r.minAng, `${r.id} rolling angle`).toBeGreaterThanOrEqual(r.thr - 0.05); if (r.minSlack !== null) expect(r.minSlack, `${r.id} numeral slack`).toBeGreaterThan(0.0199); }
});

for (const [base, lo] of [['d48', 85], ['d60~pent', 91], ['d24~triakis', 74], ['d60~triakis', 0]]) for (const pct of [lo, 100]) {
  test(`@quick roundness: ${idAt(base, pct)} rolls to a numbered face`, async ({ app }) => {
    await app.open({ query: `oddball&shape=custom&notation=1${idAt(base, pct)}`, seed: 1 });
    const r = await app.run(pd => { const out = []; for (let t = 0; t < 8; t++) { pd.simRoll({ rerolls: 0 }); for (let g = 0; g < 6 && pd.leans.some(Boolean); g++) { pd.rerollLeansNow(); pd.settleRoll(); } out.push(pd.faces[0]); } return out; });
    expect(r.every(v => Number.isInteger(v) && v >= 1)).toBe(true);
  });
}

test('@quick roundness: the slider shows for shapes with a range and is hidden for the three without', async ({ app }) => {
  test.setTimeout(300_000);
  await app.open({ query: 'oddball', seed: 1 });
  const seen = {};
  for (const id of [...Object.keys(RANGE), ...NONE, 'd20', 'd7']) {
    seen[id] = await app.run(async (pd, id) => { const m = /^d(\d+)/.exec(id), wait = t => new Promise(r => setTimeout(r, t)); if (document.getElementById('mdpanel').hidden) document.getElementById('mdbtn').click(); await wait(30);
      document.querySelector(`#mdnlist [data-n="${m[1]}"]`)?.click(); await wait(200);
      if (id.includes('~')) { (document.querySelector(`#mdvlist [data-id="${id}"]`) || document.querySelector(`#shapes [data-id="${id}"]`))?.click(); } for (let k = 0; k < 100 && pd.state.shape !== id; k++) await wait(100); await wait(300);   // the N click already picks the default die; a second tap on it would count as a double-click (add)
      const row = document.getElementById('mdround'), r = document.getElementById('mdroundr'); return { hidden: row.hidden, min: +r.min, max: +r.max, val: +r.value }; }, id);
  }
  for (const [id, lo] of Object.entries(RANGE)) expect(seen[id], id).toEqual({ hidden: false, min: lo, max: 100, val: 100 });
  for (const id of [...NONE, 'd20', 'd7']) expect(seen[id].hidden, id).toBe(true);
});

test('@quick roundness: release applies the die, persists in the settings, and the base entry stays highlighted', async ({ app }) => {
  test.setTimeout(120_000);
  await app.open({ query: 'oddball', seed: 1 });
  const r = await app.run(async pd => { const wait = t => new Promise(r => setTimeout(r, t)); document.getElementById('mdbtn').click(); await wait(30);
    document.querySelector('#mdnlist [data-n="48"]').click(); await wait(300); const rin = document.getElementById('mdroundr'); rin.value = 90; rin.dispatchEvent(new Event('input')); const before = pd.state.shape;
    rin.dispatchEvent(new Event('change')); await wait(800); return { before, after: pd.state.shape, on: document.querySelector('#mdvlist .on')?.dataset.id, val: document.getElementById('mdroundv').textContent, sides: pd.dice.length && pd.dice[0].faces.length }; });
  expect(r.before).toBe('d48'); expect(r.after).toBe('d48~round=90'); expect(r.on).toBe('d48'); expect(r.val).toBe('90'); expect(r.sides).toBe(48);
});
