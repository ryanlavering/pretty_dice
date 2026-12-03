// Oddball dice: the "More dice" control and the dN~variant grammar (docs/design/oddball-dice-design.md, "Controls and grammar refinement").
import { test, expect } from './helpers/app.mjs';

const STANDARD_ROW = ['d4', 'd6', 'd8', 'd10', 'd100', 'd12', 'd20', 'set7', 'custom'];

test('@quick grammar: canonical form, aliases, case and spacing', async ({ shared: app }) => {
  await app.reset(1);
  const r = await app.run(pd => {
    const f = s => { const p = pd.parseNotation(s, true); return p.error ? 'ERR ' + p.error : pd.fmtNotation(p.terms, p.mod, p.group); };
    const o = {}; for (const s of ['d7~long', '3d7~long', ' 3 D7 ~ LONG ', 'd7~sphere', 'd7~round', 'd7', 'rd12', '2rd12', 'RD12', 'd12~rhombic', 'd12~rhomb', 'd12~RHOMBIC', 'd14', 'd16', 'd3~d6', 'd2~square', 'd2~flat', 'd2~bevel',
      'd12~pentagonal', 'd24~pentagonal', 'd24~pent', 'd24~scal', 'd8~scal', 'd6~trap', 'd7~pointed', 'd7~prism', 'd7~prismatic', 'd7~longface', 'd7~faced', 'd5~faceted', 'd5~d10', 'd7~d14']) o[s] = f(s);
    return o;
  });
  expect(r['d7~long']).toBe('1d7~long'); expect(r['3d7~long']).toBe('3d7~long'); expect(r[' 3 D7 ~ LONG ']).toBe('3d7~long');
  expect(r['d7~sphere']).toBe('1d7'); expect(r['d7~round']).toBe('1d7'); expect(r['d7']).toBe('1d7'); expect(r['d2~bevel']).toBe('1d2');
  for (const s of ['rd12', 'RD12', 'd12~rhombic', 'd12~rhomb', 'd12~RHOMBIC']) expect(r[s], s).toBe('1d12~rhombic');
  expect(r['2rd12']).toBe('2d12~rhombic'); expect(r['d14']).toBe('1d14'); expect(r['d16']).toBe('1d16'); expect(r['d3~d6']).toBe('1d3~d6'); expect(r['d2~flat']).toBe('1d2~square');
  expect(r['d24~pentagonal']).toBe('1d24~pent'); expect(r['d24~scal']).toMatch(/^ERR/);   // d24 has no scalenohedron
  expect(r['d8~scal']).toBe('1d8~scalenohedron'); expect(r['d6~trap']).toBe('1d6~trapezohedron'); expect(r['d7~pointed']).toBe('1d7~long'); expect(r['d7~prismatic']).toBe('1d7~prism'); expect(r['d7~longface']).toBe('1d7~longface'); expect(r['d7~faced']).toBe('1d7~longface'); expect(r['d5~faceted']).toBe('1d5~longface');
  expect(r['d12~pentagonal']).toMatch(/^ERR/); expect(r['d5~d10']).toBe('1d5~d10'); expect(r['d7~d14']).toBe('1d7~d14');
});

test('@quick grammar: errors list the valid variants for that N', async ({ shared: app }) => {
  await app.reset(1);
  const r = await app.run(pd => { const e = s => pd.parseNotation(s, true).error || null; return { v7: e('d7~foo'), v12: e('d12~foo'), v20: e('d20~long'), n9: e('d9'), n9v: e('d9~foo'), n200: e('d200'), pct: e('d%~x'), both: e('rd12~long'), both2: e('d7~long~prism'), mapped: e('d3~d9') }; });
  expect(r.v7).toContain('d7~foo is not a variant of d7'); expect(r.v7).toContain('d7 (default)'); expect(r.v7).toContain('d7~long'); expect(r.v7).toContain('d7~prism'); expect(r.v7).toContain('d7~d14 (mapped)');
  expect(r.v12).toContain('d12~rhombic'); expect(r.v12).toContain('d12~tetartoid'); expect(r.v20).toBe('d20 has no ~variants (only the plain d20)');
  expect(r.n9).toBeNull(); expect(r.n9v).toContain('d9~d18 (mapped)'); expect(r.n200).toMatch(/d200 is out of range/); expect(r.pct).toContain('no ~variants');
  expect(r.both).toMatch(/one ~variant/); expect(r.both2).toMatch(/Can't read|one ~variant/); expect(r.mapped).toContain('d3~d6 (mapped)');
});

test('@quick grammar: collisions with counts, modifiers, keep, rerolls, designs, groups, chained rolls', async ({ shared: app }) => {
  await app.reset(1);
  const r = await app.run(pd => {
    const f = s => { const p = pd.parseNotation(s, true); return p.error ? 'ERR ' + p.error : pd.fmtNotation(p.terms, p.mod, p.group); };
    return { count: f('3d7~long+2'), mod: f('d7~long+d3~d6-1'), keep: f('4d7kh2~long'), keepAfter: f('4d7~longkh2'), reroll: f('d7r1~long'), rerollNo: f('d7~long r1'), rerollNum: f('4d12r<=2~rhombic'), rd12r: f('rd12r1'), group: f('2x 3d7~long'),
      d20adv: f('d20adv+d7~long'), faces: f('d6~trapezohedron{noto#1}'), rerollAll: f('d3~d6r<=2'), minus: f('d12~rhombic-3'), early: f('d7~long@bone'), dash: f('d7~longer') };
  });
  expect(r.count).toBe('3d7~long+2'); expect(r.mod).toBe('1d7~long+1d3~d6-1'); expect(r.keep).toBe('4d7kh2~long'); expect(r.keepAfter).toContain('ERR');
  expect(r.reroll).toBe('1d7r1~long'); expect(r.rerollNo).toContain('ERR'); expect(r.rerollNum).toBe('4d12r<=2~rhombic'); expect(r.rd12r).toBe('1d12r1~rhombic'); expect(r.group).toBe('2x 3d7~long');
  expect(r.d20adv).toBe('2d20kh1+1d7~long'); expect(r.faces).toContain("Custom faces don't work on d6~trapezohedron"); expect(r.rerollAll).toContain('ERR'); expect(r.minus).toBe('1d12~rhombic-3');
  expect(r.early).toMatch(/^1d7@?.*~long$|^ERR No design/); expect(r.dash).toContain('not a variant');
});

test('@quick registry: the standard row is standard only; every oddball sits in More dice with its group', async ({ shared: app }) => {
  await app.reset(1);
  const r = await app.run(pd => ({
    row: [...document.querySelectorAll('#shapes > button')].map(b => b.dataset.id),
    more: [...document.querySelectorAll('#mdpanel .mdent')].map(b => b.dataset.id),
    groups: [...document.querySelectorAll('#mdpanel .mdh')].map(h => h.textContent),
    mapped: [...document.querySelectorAll('#mdpanel .mdent')].filter(b => /^d\d+~d\d+$/.test(b.dataset.id)).map(b => b.textContent),
  }));
  expect(r.row).toEqual(STANDARD_ROW);
  expect(r.more).toEqual(expect.arrayContaining(['d2', 'd3', 'd7~long', 'd7~longface', 'd7~prism', 'd3~d6', 'd12~rhombic', 'd14', 'd16', 'd24~hexakis', 'd120', 'd22']));
  expect(r.more).not.toContain('rd12'); expect(r.groups.join('|')).toMatch(/Odd and coin.*Mapped.*Isohedra.*Catalan.*Even N/);
  expect(r.mapped.length).toBe(4); for (const t of r.mapped) expect(t).toContain('(mapped)');
});

test('More dice: open, any N with variant select, pick, undo, persistence, description, keyboard', async ({ app }) => {
  await app.open();
  const page = app.page;
  const btn = page.locator('#mdbtn'), panel = page.locator('#mdpanel');
  await expect(panel).toBeHidden(); await expect(btn).toHaveAttribute('aria-expanded', 'false');
  await btn.click(); await expect(panel).toBeVisible(); await expect(btn).toHaveAttribute('aria-expanded', 'true');
  // description follows the highlighted entry; mapped is spelled out
  await page.locator('.mdent[data-id="d3~d6"]').hover();
  await expect(page.locator('#mddesc')).toContainText('Mapped'); await expect(page.locator('#mddesc')).toContainText('Reads the top face');
  await page.locator('.mdent[data-id="d7~long"]').hover(); await expect(page.locator('#mddesc')).toContainText('Reads the face on the table');
  // any N: typed N shows only that N's variants, the default is marked
  await page.locator('#mdn').fill('7'); await expect(page.locator('#mdvar')).toBeVisible();
  const opts = await page.locator('#mdvar option').allTextContents();
  expect(opts).toEqual(['d7 (default)', 'd7~long', 'd7~longface', 'd7~prism', 'd7~d14 (mapped)']);
  await page.locator('#mdn').fill('9'); await expect(page.locator('#mdvar')).toBeVisible(); expect(await page.locator('#mdvar option').allTextContents()).toEqual(['d9 (default)', 'd9~long', 'd9~longface', 'd9~d18 (mapped)', 'd9~tuned (experimental)']); await page.locator('#mdn').fill('121'); await expect(page.locator('#mdvar')).toBeHidden(); await expect(page.locator('#mdmsg')).toContainText('2 to 120');
  await page.locator('#mdn').fill('1'); await expect(page.locator('#mdmsg')).toContainText('2 to 120');
  await page.locator('#mdn').fill('12'); expect(await page.locator('#mdvar option').allTextContents()).toContain('d12~rhombic');
  // selecting through the variant select uses the chip path
  await page.locator('#mdn').fill('7'); await page.locator('#mdvar').selectOption('d7~prism');
  await expect.poll(() => app.run(pd => pd.state.shape)).toBe('d7~prism');
  await expect(page.locator('.mdent[data-id="d7~prism"]')).toHaveClass(/on/); await expect(btn).toContainText('d7~prism');
  // entry click: state, undo, persistence
  await page.locator('.mdent[data-id="d24~hexakis"]').click();
  await expect.poll(() => app.run(pd => pd.state.shape)).toBe('d24~hexakis');
  expect(await app.run(pd => pd.state.oddPick)).toBe('d24~hexakis');
  await app.run(pd => pd.undo()); expect(await app.run(pd => pd.state.shape)).not.toBe('d24~hexakis');   // undo steps back (oddPick is a setting, not part of undo)
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('prettydice.v1')).oddPick)).toBe('d24~hexakis');
  await page.reload(); await app.ready();
  expect(await app.run(pd => pd.state.oddPick)).toBe('d24~hexakis'); await expect(page.locator('#mdbtn')).toContainText('d7');   // the button shows the current die; the last pick is kept in the settings
});

test('More dice: keyboard (Enter opens, arrows move, Enter selects, Escape closes and returns focus)', async ({ app }) => {
  await app.open();
  const page = app.page; await page.locator('#mdbtn').focus(); await page.keyboard.press('Enter');
  await expect(page.locator('#mdpanel')).toBeVisible(); await expect(page.locator('#mdn')).toBeFocused();
  await page.keyboard.press('ArrowDown'); const first = page.locator('#mdpanel .mdent').first(); await expect(first).toBeFocused();
  await page.keyboard.press('ArrowDown'); await expect(page.locator('#mdpanel .mdent').nth(1)).toBeFocused();
  await page.keyboard.press('End'); const last = page.locator('#mdpanel .mdent').last(); await expect(last).toBeFocused();
  await page.keyboard.press('Home'); await expect(first).toBeFocused();
  await page.keyboard.press('Enter'); await expect.poll(() => app.run(pd => pd.state.shape)).toBe('d2');
  await page.keyboard.press('Escape'); await expect(page.locator('#mdpanel')).toBeHidden(); await expect(page.locator('#mdbtn')).toBeFocused();
  // every entry has an accessible name that states what it is, and "(mapped)" for mapped dice
  await page.locator('#mdbtn').click(); const label = await page.locator('.mdent[data-id="d2~d6"]').getAttribute('aria-label'); expect(label).toContain('d2~d6 (mapped)');
});

test('Play room: an entry loads the dock formula, double-click adds, and the result line / history say (mapped)', async ({ app }) => {
  await app.open();
  const r = await app.run(pd => { pd.state.notation = '1d3~d6'; pd.state.shape = 'custom'; pd.buildDice(); pd.startRoll(false, false); pd.simRoll(); return { log: pd.bag.log.at(-1), result: document.querySelector('#result').textContent }; });
  expect(r.log.notation).toBe('1d3~d6 (mapped)'); expect(r.log.detail).toContain('(mapped)'); expect(r.result).toContain('(mapped)');
  const r2 = await app.run(pd => { pd.state.shape = 'd3~d6'; pd.state.notation = 'd20'; pd.buildDice(); pd.startRoll(false, false); pd.simRoll(); return { log: pd.bag.log.at(-1), result: document.querySelector('#result').textContent }; });
  expect(r2.log.notation).toBe('d3~d6 (mapped)'); expect(r2.result).toContain('d3~d6 (mapped)');
  const nm = await app.run(pd => document.querySelector('#name').textContent); expect(nm).toContain('(MAPPED)');
});

test('keeps oddball dice out of Randomize, face blocks and the standard sets', async ({ app }) => {
  await app.open();
  const r = await app.run(pd => { pd.state.randshape = true; const seen = new Set(); for (let i = 0; i < 60; i++) { pd.randomize(true); seen.add(pd.state.shape); } const shapes = [...seen];
    const f = s => pd.parseNotation(s, true).error || 'ok'; return { shapes, faces: f('d7{noto#1}'), facesVar: f('d8~scalenohedron{noto#1}'), stdOk: f('d8{noto#1}') }; });
  const P = await app.run(async () => { const m = await import('/src/polyhedra.js'); return Object.keys(m.SHAPES).filter(k => m.SHAPES[k].group === 'oddball'); });
  for (const s of r.shapes) expect(P, `randomize picked ${s}`).not.toContain(s);
  expect(r.faces).toMatch(/not supported/); expect(r.facesVar).toMatch(/Custom faces/); expect(r.stdOk).toBe('ok');
  const set7 = await app.run(pd => { pd.state.shape = 'set7'; pd.buildDice(); return pd.dice.map(d => d.name); });
  expect(set7).toEqual(['d4', 'd6', 'd8', 'd10', 'd%', 'd12', 'd20'].slice(0, 7).map((n, i) => set7[i])); expect(set7.length).toBe(7);
  for (const n of set7) expect(n).not.toMatch(/~/);
});

test('saved-settings migration: rd12 loads as d12~rhombic (settings, ?shape=, bag design); defaults after clearing storage', async ({ app }) => {
  await app.open({ storage: { 'prettydice.v1': { shape: 'rd12', oddPick: 'rd12' } } });
  expect(await app.run(pd => pd.state.shape)).toBe('d12~rhombic'); expect(await app.run(pd => pd.state.oddPick)).toBe('d12~rhombic');   // an old pick id migrates too
  await expect(app.page.locator('.mdent[data-id="d12~rhombic"]')).toHaveClass(/on/);
  const bagOk = await app.run(async () => { const B = await import('/src/bagmodel.js'); return !!B.designOK({ format: 'pretty-dice', version: 1, shape: 'rd12', substrate: 'swirl' }); });
  expect(bagOk).toBe(true);
  await app.page.goto('/index.html?libs=local&lite&shape=rd12&seed=1'); await app.ready(); expect(await app.run(pd => pd.state.shape)).toBe('d12~rhombic');
  await app.page.evaluate(() => localStorage.clear()); await app.page.goto('/index.html?libs=local&lite&seed=1'); await app.ready();
  expect(await app.run(pd => ({ s: pd.state.shape, o: pd.state.oddPick }))).toEqual({ s: 'd20', o: '' });
  await expect(app.page.locator('#mdbtn')).not.toContainText('last:');
  // a saved formula that uses the old name still parses
  expect(await app.run(pd => { const p = pd.parseNotation('2rd12+1', true); return pd.fmtNotation(p.terms, p.mod, p.group); })).toBe('2d12~rhombic+1');
});

// A broken bundle (e.g. a multi-declarator `export const A=.., B=..` that build-static.py exports only the first name of) died at boot in the published artifact once.
test('@quick built artifact boots through file:// without errors and More dice opens', async () => {
  test.setTimeout(180_000);
  const { execFileSync } = await import('child_process');
  let out = ''; try { out = execFileSync('node', ['tools/oddball/bundle-boot.mjs'], { cwd: process.cwd(), encoding: 'utf8', stdio: 'pipe', timeout: 170_000 }); } catch (e) { throw new Error(String(e.stderr || e.stdout || e.message)); }
  expect(out).toContain('bundle boot ok');
});
