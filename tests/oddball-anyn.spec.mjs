// Oddball Phase 2: any N from 2 to 120 always yields a die (native, or a mapped carrier with void faces).
import { test, expect } from './helpers/app.mjs';

const SMOKE = ['d9', 'd11', 'd13', 'd37', 'd97'];

test('@quick any N 2..120: every N has a die that builds, labels exactly 1..N, congruent equidistant numbered faces, void faces documented', async ({ app }) => {
  test.setTimeout(180_000);
  await app.open({ query: 'oddball' });
  const res = await app.run(async () => {
    const O = await import('/src/oddball.js'), P = await import('/src/polyhedra.js'), out = {}, pd = window.__pd;
    const area = f => { let a = 0; const p = f.pts; for (let k = 1; k < p.length - 1; k++) a += new p[0].constructor().subVectors(p[k], p[0]).cross(new p[0].constructor().subVectors(p[k + 1], p[0])).length() / 2; return a; };
    for (let N = 2; N <= 120; N++) {
      if (N === 100) { out[N] = { pair: true, ok: !!P.SHAPES.d100.pair }; continue; }   // d100 is the percentile pair, not a single die
      const sh = P.SHAPES['d' + N]; if (!sh) { out[N] = { missing: true }; continue; }
      const o = P.ODDBALLS.find(x => x.id === 'd' + N);
      if (!o) { out[N] = { standard: true }; continue; }   // d4 d6 d8 d10 d12 d14 d16 d20: the classics
      const v = o.verts(), R = Math.max(...v.map(x => x.length())); v.forEach(x => x.multiplyScalar(1 / R));
      const faces = P.hull(v), labs = o.labelFaces ? o.labelFaces(faces) : P.assignLabels(faces, o.labels), num = labs.map((l, i) => l == null ? -1 : i).filter(i => i >= 0);
      const a0 = area(faces[num[0]]), dA = Math.max(...num.map(i => Math.abs(area(faces[i]) - a0))), dD = Math.max(...num.map(i => Math.abs(faces[i].d - faces[num[0]].d)));
      const st = O.stableFaces(v, faces), mult = o.mult || 1;
      out[N] = { sides: o.sides, family: o.family, faces: faces.length, numbered: num.length, mult, voids: faces.length - num.length, labels: labs.filter(l => l != null).sort((a, b) => a - b), dA, dD,
        stableNumbered: num.every(i => st.includes(i)), stableAll: st.length === faces.length, stableIsNumbered: JSON.stringify(st) === JSON.stringify(num), curved: !!o.curved, carrier: o.carrier || null, desc: O.describeShape(P.SHAPES, o.id), unequal: !!o.unequal,
        parse: pd.parseNotation('d' + N, true).error || 'ok', variants: O.variantList(P.SHAPES, N).length };
    }
    return out;
  });
  let worst = { rate: 0, N: 0 }; const table = [];
  for (let N = 2; N <= 120; N++) {
    const r = res[N]; expect(r, `d${N}`).toBeTruthy();
    if (r.pair || r.standard) continue;
    expect(r.missing, `d${N} has a die`).toBeFalsy();
    expect(r.parse, `d${N} parses`).toBe('ok'); expect(r.variants, `d${N} variant list`).toBeGreaterThan(0);
    expect(r.sides).toBe(N);
    if (!r.curved && r.family !== 'long') expect(r.faces, `d${N}: hull face count`).toBeGreaterThanOrEqual(r.numbered);
    expect(r.labels, `d${N}: labels exactly 1..N${r.mult > 1 ? ' x' + r.mult : ''}`).toEqual(Array.from({ length: N * r.mult }, (_, i) => (i % N) + 1).sort((a, b) => a - b));
    if (!r.unequal) { expect(r.dA, `d${N}: numbered faces congruent`).toBeLessThan(1e-6); expect(r.dD, `d${N}: numbered faces equidistant`).toBeLessThan(1e-6); }   // tuned dice are not symmetric: tests/oddball-tuned.spec.mjs covers them
    expect(r.stableNumbered, `d${N}: every numbered face is stable`).toBe(true);
    if (r.carrier) { expect(r.desc, `d${N} description`).toContain('Mapped'); expect(r.desc).toContain(r.carrier); if (r.voids) { expect(r.stableAll, `d${N}: void faces are stable rests that are re-rolled`).toBe(true); const rate = r.voids / r.faces; table.push(`d${N}:${r.carrier}:${r.voids}`); if (rate > worst.rate) worst = { rate, N }; } }
    else if (!r.curved && r.family !== 'long' && r.family !== 'mapped') expect(r.stableIsNumbered || r.unequal, `d${N}: stable faces = numbered set`).toBeTruthy();
  }
  console.log(table.join(" "));
  console.log(`worst carrier void share: d${worst.N} ${(worst.rate * 100).toFixed(0)}%`);
  expect(worst.rate, 'void share stays under half').toBeLessThan(.5);
});

test('@quick any N: errors only outside 2..120 and for d1 (parked)', async ({ shared: app }) => {
  await app.reset(1);
  const r = await app.run(pd => { const e = s => pd.parseNotation(s, true).error || null; return { d1: e('d1'), d121: e('d121'), d0: e('d0'), d37: e('3d37+2'), long: e('d25~long'), mapped: e('d9~d18'), bad: e('d37~long') }; });
  expect(r.d1).toContain('parked'); expect(r.d121).toContain('2 to 120'); expect(r.d0).toContain('2 to 120');
  expect(r.d37).toBeNull(); expect(r.long).toBeNull(); expect(r.mapped).toBeNull(); expect(r.bad).toMatch(/no ~variants|not a variant/);
});

for (const id of SMOKE) {
  test(`oddball ${id}: 6 seeded rolls settle with a label in 1..N`, async ({ app }) => {
    test.setTimeout(120_000);
    const N = parseInt(id.slice(1), 10);
    await app.open({ query: `oddball&shape=${encodeURIComponent(id)}`, seed: 7 });
    const rolls = await app.run(pd => { const out = []; for (let k = 0; k < 6; k++) { const r = pd.simRoll({ rerolls: 6 }); out.push({ settled: r.settled, leans: r.leans, label: r.dice[0] && r.dice[0].label }); } return out; });
    rolls.forEach((r, k) => {
      expect(r.settled, `${id} roll ${k}: settled`).toBe(true); expect(r.leans, `${id} roll ${k}: no lean left`).toBe(0);
      expect(Number.isInteger(r.label) && r.label >= 1 && r.label <= N, `${id} roll ${k}: label ${r.label} in 1..${N}`).toBe(true);
    });
  });
}

test('More dice: typing any N gives a variant select (default marked) and a description saying native or mapped', async ({ app }) => {
  await app.open({ query: 'oddball' }); await app.nav.toPlay();
  const page = app.page; await page.locator('#mdbtn').click();
  const typed = async n => { await page.locator('#mdn').fill(String(n)); await page.locator('#mdn').press('Enter'); await page.waitForTimeout(100);
    return { opts: await page.locator('#mdvlist .mdent').evaluateAll(bs => bs.map(b => b.querySelector('.mdn').textContent)), desc: await page.locator('.mddesc, #mddesc').first().textContent().catch(() => ''), shape: await app.run(pd => pd.state.shape), msg: await page.locator('#mdmsg').textContent() }; };
  const a = await typed(11); expect(a.opts[0]).toMatch(/^d11 (default|alias for d11~)/); expect(a.opts).toContain('d11~long'); expect(a.opts.join()).toContain('d11~d22 (mapped)');
  const b = await typed(37); expect(b.opts).toEqual(['d37 default (mapped)', 'd37~gem (approx.)']); expect(b.msg).toContain('1 variant');
  const c = await typed(121); expect(c.msg).toContain('2 to 120'); const d = await typed(1); expect(d.msg).toContain('2 to 120');
});

// regression: a rest on a void face used to get a topple kick that pushed the die onto a neighbouring face (d97 on d120: two faces at twice their share, chi2 162 to 214 at 96 df)
test('mapped carrier d61 on d120: 1500 seeded throws are fair (chi2 < 99.7 at 60 df), voids thrown again', async ({ app }) => {
  test.setTimeout(240_000);
  await app.open({ query: 'oddball&shape=d61', seed: 12 });
  const r = await app.run(pd => { const c = Array(62).fill(0); let none = 0, left = 0; for (let k = 0; k < 1500; k++) { const o = pd.simRoll({ rerolls: 10, maxSteps: 3000 }); left += o.leans;   // e6: a void rest is a lean, thrown again through the leaning flow (a rerolls round each)   // 3000 steps (50 s): each void rest is thrown again at once and the stability gate may wait up to 4 s per roll on a die propped at the apron boundary, so a run of void rests outlasts the old 1500-step budget in 3% of throws (measured 18 of 400, 0 of 400 at 3000); the roll finishes, it is only slower
       const l = o.dice[0] && o.dice[0].label; if (l >= 1 && l <= 61) c[l]++; else none++; } return { c, none, left }; });
  const n = r.c.reduce((a, b) => a + b, 0), e = n / 61; let chi = 0; for (let k = 1; k <= 61; k++) chi += (r.c[k] - e) ** 2 / e;
  console.log(`d61: n=${n} chi2=${chi.toFixed(1)} none=${r.none}`);
  expect(r.none / 1500, "unresolved rests (cocked on the wall) stay rare").toBeLessThan(.01); expect(chi).toBeLessThan(99.7);
});
