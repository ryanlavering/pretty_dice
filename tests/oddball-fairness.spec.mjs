// Fairness of approximated oddball dice (Pass 5b): the TV upper bound from stored chi-square records, the "Approx. dice >= X% fair" threshold, and the dN default rule.
import { test, expect } from './helpers/app.mjs';
import * as F from '../src/oddball-fairness.js';

test('@quick fairness: gamma/non-central chi-square building blocks match known values', () => {
  expect(F.gammaP(1, 1)).toBeCloseTo(1 - Math.exp(-1), 8); expect(F.gammaP(0.5, 2)).toBeCloseTo(0.9544997, 6);
  expect(F.ncChi2Cdf(2, 2, 0)).toBeCloseTo(1 - Math.exp(-1), 8);
  expect(F.ncChi2Cdf(5, 3, 4)).toBeCloseTo(0.3993, 3);   // Monte Carlo of the sum of three squares with mean (2,0,0), 400000 draws: 0.3997
});

test('@quick fairness: the TV bound shrinks with more samples and grows with chi2; percentage = 100 (1 - bound)', () => {
  const b = (c, n, N) => F.tvUpperBound(c, n, N);
  expect(b(8, 20000, 9)).toBeLessThan(b(8, 2000, 9)); expect(b(30, 5000, 9)).toBeGreaterThan(b(8, 5000, 9)); expect(b(8, 5000, 9)).toBeGreaterThan(0); expect(b(8, 5000, 9)).toBeLessThan(0.5);
  expect(F.tvUpperBound(1e9, 100, 9)).toBe(1); expect(F.tvUpperBound(5, 0, 9)).toBe(1);
  const t = { 'gem:9': [8, 20000, 'e5'], 'gem:11': [30, 3000, 'e5'] };
  expect(F.fairPct('gem', 9, t)).toBeCloseTo(100 * (1 - b(8, 20000, 9)), 9); expect(F.fairPct('gem', 9, t)).toBeGreaterThan(98); expect(F.fairPct('gem', 11, t)).toBeLessThan(97);
  expect(F.fairPct('gem', 13, t)).toBeNull();
});

test('@quick fairness: threshold rule (no record = not passing, except at 0; exact dice are never rated)', () => {
  const t = { 'gem:9': [8, 20000, 'e5'], 'gem:11': [30, 3000, 'e5'] };
  expect(F.passesFair('gem', 9, 98, t)).toBe(true); expect(F.passesFair('gem', 11, 98, t)).toBe(false); expect(F.passesFair('gem', 13, 98, t)).toBe(false);
  expect(F.passesFair('gem', 13, 0, t)).toBe(true); expect(F.passesFair('gem', 11, 90, t)).toBe(F.fairPct('gem', 11, t) >= 90);
  expect(F.fairKind({ gum: true })).toBe('gum'); expect(F.fairKind({ gem: true })).toBe('gem'); expect(F.fairKind({ prismKind: true })).toBe('prism'); expect(F.fairKind({ id: 'd7', curved: true })).toBeNull(); expect(F.fairKind({ family: 'mapped' })).toBeNull();
  expect(F.fairText('gem', 13, t)).toMatch(/unrated/); expect(F.fairText('gem', 9, t)).toMatch(/% fair$/);
  expect(F.FAIR_DEFAULT).toBe(96);
});

test('@quick fairness: stored e5 records exist for the gem dice and carry the engine version', () => {
  for (const N of [9, 11, 13, 15, 35]) { const r = F.getRecord('gem', N); expect(r, `gem:${N}`).not.toBeNull(); expect(r.engine).toBe('e5'); expect(r.n).toBeGreaterThan(1000); }
  expect(F.getRecord('gem', 37)).toBeNull();
});

test('@quick fairness: variant lists hide approximate dice below the threshold; typed notation falls back with a note; plain dN follows the rule', async ({ shared: app }) => {
  await app.reset(1);
  const r = await app.run(async pd => {
    const F = await import('/src/oddball-fairness.js'), was = (await import('/src/oddball.js')).getFairMin(); for (const k of ['gum:7', 'gem:7', 'prism:7', 'gum:9', 'gum:5']) delete F.FAIR_RECORDS[k]; F.FAIR_RECORDS['gem:9'] = [7.9, 2700, 'e5']; F.FAIR_RECORDS['gem:35'] = [56.5, 10500, 'e5'];   // pin the records these assertions rely on (the stored ones are re-measured by tools/oddball/fair-record.mjs)
    const O = await import('/src/oddball.js'), P = await import('/src/polyhedra.js'), S = P.SHAPES, ids = (N, thr) => O.variantList(S, N, thr).map(v => v.id), out = {};
    out.v9_98 = ids(9, 98); out.v9_0 = ids(9, 0); out.v7_98 = ids(7, 98); out.v37_98 = ids(37, 98); out.v37_0 = ids(37, 0); out.v35_96 = ids(35, 96);
    out.def35_96 = O.defaultVariant(S, 35, 96); out.def35_98 = O.defaultVariant(S, 35, 98); out.def11 = O.defaultVariant(S, 11, 0); out.def35_0 = O.defaultVariant(S, 35, 0);
    O.setFairMin(98); const n1 = pd.parseNotation('d9~gem', true); out.note = n1.note; out.fell = n1.terms[0].variant || null;
    O.setFairMin(0); const n2 = pd.parseNotation('d9~gem', true); out.noteOff = n2.note || null; out.gem = n2.terms[0].variant;
    O.setFairMin(96); const n3 = pd.parseNotation('d35', true); out.plain35 = n3.terms[0].variant || null; out.fmt = pd.fmtNotation(n3.terms, n3.mod, n3.group); const n4 = pd.parseNotation('d35~mapped', true); out.mapped35 = n4.error || n4.terms[0].variant;
    out.def9_96 = O.defaultVariant(S, 9, 96); out.def7_96 = O.defaultVariant(S, 7, 96); out.def5_96 = O.defaultVariant(S, 5, 96); out.v9_96 = ids(9, 96); O.setFairMin(96); const q1 = pd.parseNotation('d9', true), q2 = pd.parseNotation('d9~barrel', true), q3 = pd.parseNotation('d7', true); out.p9 = q1.terms[0].variant || null; out.b9 = q2.terms[0].variant || null; out.p7 = q3.terms[0].variant || null;
    O.setFairMin(98); out.b9_98 = pd.parseNotation('d9~barrel', true).terms[0].variant || null; out.p9_98 = pd.parseNotation('d9', true).terms[0].variant || null; const n5 = pd.parseNotation('d35', true); out.plain35_98 = n5.terms[0].variant || null; const n6 = pd.parseNotation('d7~barrel', true); out.barrel = n6.error || n6.terms[0].variant || 'default';
    out.desc = O.describeShape(S, 'd9~gem'); out.descLong = O.describeShape(S, 'd9~long'); out.getMin = O.getFairMin(); O.setFairMin(was);   // the shared page keeps its own threshold for the specs that follow
    return out;
  });
  expect(r.v9_98).toEqual(['d9', 'd9~long', 'd9~d18']); expect(r.v9_0).toEqual(['d9', 'd9~long', 'd9~d18', 'd9~gem', 'd9~gum']); expect(r.v7_98).toEqual(['d7', 'd7~long', 'd7~d14']);
  expect(r.v37_98).toEqual(['d37']); expect(r.v37_0).toEqual(['d37', 'd37~gem']);
  expect(r.def35_96).toBe('gem'); expect(r.def35_98).toBeNull(); expect(r.def11).toBeNull(); expect(r.def35_0).toBeNull();
  expect(r.v35_96[0]).toBe('d35~gem'); expect(r.v35_96).toContain('d35~mapped');
  expect(r.note).toMatch(/d9~gem is .*% fair, below your 98% setting/); expect(r.fell).toBeNull(); expect(r.noteOff).toBeNull(); expect(r.gem).toBe('gem');
  expect(r.plain35).toBe('gem'); expect(r.fmt).toBe('1d35~gem'); expect(r.mapped35).toBe('mapped'); expect(r.plain35_98).toBeNull(); expect(r.barrel).toBe('default');
  expect(r.def9_96).toBe('gem'); expect(r.def7_96).toBeNull(); expect(r.def5_96).toBeNull(); expect(r.v9_96[0]).toBe('d9~gem'); expect(r.v9_96).toContain('d9~barrel'); expect(r.p9).toBe('gem'); expect(r.b9).toBe('barrel'); expect(r.p7).toBeNull(); expect(r.b9_98).toBeNull(); expect(r.p9_98).toBeNull();   // d3, d5, d7 keep the barrel; from d9 a passing gem is plain dN
  expect(r.desc).toMatch(/Experimental \(\d+\.\d% fair\)/); expect(r.descLong).not.toMatch(/% fair/);
});

test('slider in More dice: default 96, hides and shows approximate dice, persists as a setting and is not part of a die design', async ({ app }) => {
  test.setTimeout(120_000);
  await app.open({ query: 'oddball&fair=98' }); await app.nav.toPlay();
  await app.run(async () => { const F = await import('/src/oddball-fairness.js'); for (const k of ['gum:9', 'gem:9']) delete F.FAIR_RECORDS[k]; F.FAIR_RECORDS['gem:9'] = [7.9, 2700, 'e5']; });
  const page = app.page; await page.locator('#mdbtn').click();
  const slider = page.locator('#mdfairr'); await expect(slider).toHaveValue('96');   // the default; the rest of this test runs at 98
  await slider.evaluate(el => { el.value = '98'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }); await expect(slider).toHaveValue('98'); await expect(page.locator('#mdfairv')).toHaveText('98%'); await expect(page.locator('#mdfairn')).toContainText('approximate');
  await page.locator('#mdnlist [data-n="9"]').click();
  // d9 default is the barrel: its row is listed twice (alias row 'd9' and 'd9~barrel', both id d9)
  const ids = async () => page.locator('#mdvlist .mdent').evaluateAll(bs => bs.map(b => b.dataset.id));
  expect(await ids()).toEqual(['d9', 'd9', 'd9~long', 'd9~d18']); await expect(page.locator('#mdhid')).toContainText('Hidden by the 98% fairness setting'); await expect(page.locator('#mdhid')).toContainText('d9~gum');
  await slider.evaluate(el => { el.value = '0'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
  await expect(page.locator('#mdfairv')).toHaveText('off'); expect(await ids()).toEqual(['d9', 'd9', 'd9~long', 'd9~d18', 'd9~gem', 'd9~gum']);
  await page.locator('#mdvlist [data-id="d9~gem"]').hover(); await expect(page.locator('#mddesc')).toContainText('% fair');
  const st = await app.run(pd => ({ saved: JSON.parse(localStorage.getItem('prettydice.v1')).fairMin, design: JSON.stringify(pd.designToJSON()).includes('fairMin') }));
  expect(st.saved).toBe(0); expect(st.design).toBe(false);
  await slider.evaluate(el => { el.value = '99'; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); });
  expect(await ids()).toEqual(['d9', 'd9', 'd9~long', 'd9~d18']);
});

test('plain dN is listed as an alias when it is shorthand for the gem (d35 at the default threshold)', async ({ app }) => {
  await app.open({ query: 'oddball&fair=96' }); await app.nav.toPlay();
  const page = app.page; await page.locator('#mdbtn').click(); await page.locator('#mdnlist [data-n="35"]').click();
  const names = await page.locator('#mdvlist .mdent .mdn').evaluateAll(es => es.map(e => e.textContent));
  expect(names[0]).toMatch(/^d35\s*alias for d35~gem/); expect(names[1]).toMatch(/^d35~gem/);
});

test('d7~barrel is listed: plain d7 as an alias row, then d7~barrel (the default barrel die)', async ({ app }) => {
  await app.open({ query: 'oddball&fair=96' }); await app.nav.toPlay();
  const page = app.page; await page.locator('#mdbtn').click(); await page.locator('#mdnlist [data-n="7"]').click();
  const names = await page.locator('#mdvlist .mdent .mdn').evaluateAll(es => es.map(e => e.textContent));
  expect(names[0]).toMatch(/^d7\s*alias for d7~barrel/); expect(names[1]).toMatch(/^d7~barrel/); expect(names.some(n => /^d7~long/.test(n))).toBe(true);
  await page.locator('#mdvlist .mdent').nth(1).click(); expect(await app.run(pd => pd.dice[0].shape || pd.state.shape)).toBeTruthy();
});

test('typed dN~gem builds the gem where plain dN means the gem (a set of 10d9~gem is not the barrel)', async ({ app }) => {
  await app.open({ query: 'oddball&fair=96' });
  const r = await app.run(async pd => { const out = {}; for (const n of ['d9', 'd9~gem', '10d9~gem', 'd9~barrel']) { pd.state.shape = 'custom'; pd.state.notation = n; await pd.buildDice(); out[n] = [pd.dice[0].name, pd.dice[0].faces.length]; } out.terms = pd.parseNotation('10d9~gem', true).terms[0].variant; return out; });
  expect(r['d9'][0]).toBe('d9~gem'); expect(r['d9~gem'][0]).toBe('d9~gem'); expect(r['10d9~gem'][0]).toBe('d9~gem'); expect(r['d9~barrel'][0]).toBe('d9~barrel'); expect(r['d9~gem'][1]).toBe(r['d9'][1]); expect(r.terms).toBe('gem');
});
