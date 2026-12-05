// Solid export slice 2: 3MF writer (structure, slicer hints on/off), whole-set row layout, numerals as a separate body.
import { test, expect } from './helpers/app.mjs';
import fs from 'node:fs';

// minimal store-only zip reader (the writer is store-only)
const unzip = u8 => { const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let e = u8.length - 22; while (dv.getUint32(e, true) !== 0x06054b50) e--;
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = {};
  for (let i = 0; i < n; i++) { const sz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), off = dv.getUint32(p + 42, true); const name = Buffer.from(u8.subarray(p + 46, p + 46 + nl)).toString();
    const l = 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true); out[name] = Buffer.from(u8.subarray(off + l, off + l + sz)).toString(); p += 46 + nl; }
  return out; };
export const parse3mf = b64 => { const z = unzip(new Uint8Array(Buffer.from(b64, 'base64'))); const m = z['3D/3dmodel.model'];
  const objects = [...m.matchAll(/<object id="(\d+)" name="([^"]*)" type="model"><mesh><vertices>(.*?)<\/vertices><triangles>(.*?)<\/triangles>/gs)].map(o => {
    const v = [...o[3].matchAll(/x="([-\d.e]+)" y="([-\d.e]+)" z="([-\d.e]+)"/g)].map(a => [+a[1], +a[2], +a[3]]); const t = [...o[4].matchAll(/v1="(\d+)" v2="(\d+)" v3="(\d+)"/g)].map(a => [+a[1], +a[2], +a[3]]);
    const ed = new Map(); for (const [a, b, c] of t) for (const [p, q] of [[a, b], [b, c], [c, a]]) ed.set(p + '_' + q, (ed.get(p + '_' + q) || 0) + 1);
    let open = 0; for (const [k, c] of ed) { const [p, q] = k.split('_'); if (c !== 1 || ed.get(q + '_' + p) !== 1) open++; }
    let vol = 0; for (const [a, b, c] of t) { const A = v[a], B = v[b], C = v[c]; vol += (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6; }
    const bb = [0, 1, 2].map(k => [Math.min(...v.map(p => p[k])), Math.max(...v.map(p => p[k]))]);
    return { id: +o[1], name: o[2], nv: v.length, nt: t.length, open, vol, bb }; });
  const items = [...m.matchAll(/<item objectid="(\d+)" transform="([^"]*)"/g)].map(a => ({ id: +a[1], tr: a[2].split(' ').map(Number) }));
  return { z, m, objects, items }; };
const build = (app, shape, notation) => app.run(async (pd, [shape, notation]) => { const s = pd.state; s.shape = shape; if (notation) s.notation = notation; s.radius = 0; s.panel = 0; s.numRaised = false; s.filigree = 'none'; s.sizeMm = null; await pd.buildDice(); }, [shape, notation]);

test('d20 3MF with hints: structure, unit, watertight, owner recipe keys; tip enables supports, flat does not', async ({ shared: app }) => {
  await app.reset(1); await build(app, 'd20');
  for (const orient of ['tip', 'flat']) {
    const r = await app.run((pd, o) => pd.export3mf({ orient: o, hints: true }), orient); const P = parse3mf(r.b64);
    expect(P.m).toContain('unit="millimeter"'); expect(Object.keys(P.z).sort()).toEqual(['3D/3dmodel.model', 'Metadata/model_settings.config', '[Content_Types].xml', '_rels/.rels']);
    expect(P.objects.length).toBe(1); expect(P.items.length).toBe(1); expect(P.items[0].id).toBe(P.objects[0].id);
    const o = P.objects[0]; expect(o.open).toBe(0); expect(o.vol).toBeGreaterThan(0); expect(o.nt).toBeGreaterThan(500); expect(o.nv).toBeLessThan(o.nt);   // shared/indexed
    const c = P.z['Metadata/model_settings.config']; expect(c).toContain(`<object id="${o.id}">`);
    for (const k of ['sparse_infill_density" value="100%', 'seam_position" value="random']) expect(c).toContain(k);
    if (orient === 'tip') for (const k of ['enable_support" value="1', 'support_type" value="tree(auto)', 'support_style" value="organic']) expect(c).toContain(k); else expect(c).not.toContain('enable_support');
  }
  const off = parse3mf((await app.run(pd => pd.export3mf({ orient: 'tip', hints: false }))).b64);
  expect(off.z['Metadata/model_settings.config']).toBeUndefined(); expect(off.objects.length).toBe(1);
  const fs_ = process.env.PD_EXPORT_SAMPLES; if (fs_ !== '0') { fs.mkdirSync('/home/ryan/export-test', { recursive: true });
    fs.writeFileSync('/home/ryan/export-test/d20-22mm-tip-hints.3mf', Buffer.from((await app.run(pd => pd.export3mf({ orient: 'tip', hints: true }))).b64, 'base64')); }
});

test('whole set: dice in a row, bboxes do not overlap (gap 5 mm), one object each; limit message', async ({ shared: app }) => {
  await app.reset(1); await build(app, 'set7');
  const r = await app.run(pd => pd.export3mf({ set: true, orient: 'flat', hints: true })); const P = parse3mf(r.b64);
  expect(P.objects.length).toBe(r.count); expect(P.items.length).toBe(r.count); expect(r.count).toBeGreaterThan(3);
  const bb = P.objects.map((o, i) => ({ x0: o.bb[0][0] + P.items[i].tr[9], x1: o.bb[0][1] + P.items[i].tr[9], y0: o.bb[1][0] + P.items[i].tr[10], y1: o.bb[1][1] + P.items[i].tr[10], z0: o.bb[2][0] }));
  for (let i = 0; i < bb.length; i++) for (let j = i + 1; j < bb.length; j++) { const gx = Math.max(bb[j].x0 - bb[i].x1, bb[i].x0 - bb[j].x1), gy = Math.max(bb[j].y0 - bb[i].y1, bb[i].y0 - bb[j].y1); expect(Math.max(gx, gy)).toBeGreaterThanOrEqual(4.99); }   // grid: every pair is 5 mm apart in x or y
  const cols = Math.ceil(Math.sqrt(bb.length)), ys = new Set(bb.map(b => Math.round((b.y0 + b.y1) / 2 / 8))); expect(ys.size).toBeLessThanOrEqual(Math.ceil(bb.length / cols) * 2); for (const b of bb) expect(b.z0).toBeCloseTo(0, 2);
  for (const o of P.objects) { expect(o.open).toBe(0); expect(o.vol).toBeGreaterThan(0); } expect(P.objects[0].name).toMatch(/-1$/);
  test.setTimeout(240_000);
  const big = await app.run(async pd => { try { await pd.export3mf({ set: true, over: 13 }); return 'ok'; } catch (e) { return String(e.message); } });
  expect(big).toBe('ok');   // 7 dice are under the cap
});

test('mixed set d6 + d20 + d7 sample and numerals body: body + numerals = full volume within 1%', async ({ shared: app }) => {
  test.setTimeout(240_000);
  await app.reset(1); await build(app, 'custom', '1d6+1d20+1d7~barrel');
  const n = await app.run(pd => pd.dice.length); expect(n).toBe(3);
  const r = await app.run(pd => pd.export3mf({ set: true, orient: 'flat', hints: true })); const P = parse3mf(r.b64); expect(P.objects.length).toBe(3);
  fs.mkdirSync('/home/ryan/export-test', { recursive: true }); fs.writeFileSync('/home/ryan/export-test/set-d6-d20-d7.3mf', Buffer.from(r.b64, 'base64'));
  await build(app, 'd20');
  const full = (await app.run(pd => pd.exportSolid({}))).stats, rn = await app.run(pd => pd.export3mf({ numerals: true, orient: 'flat', hints: true })); const Q = parse3mf(rn.b64);
  expect(Q.objects.length).toBe(2); expect(Q.objects.map(o => o.name)[0]).toMatch(/-body$/); expect(Q.objects[1].name).toMatch(/-numerals$/); expect(Q.items.length).toBe(2);
  for (const o of Q.objects) { expect(o.open).toBe(0); expect(o.vol).toBeGreaterThan(0); }
  expect(Q.items[0].tr.slice(9)).toEqual(Q.items[1].tr.slice(9));
  expect(Math.abs((Q.objects[0].vol + Q.objects[1].vol) / full.bodyVolume - 1)).toBeLessThan(.01);
});
