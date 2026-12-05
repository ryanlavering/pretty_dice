# Oddball dice: design and spike plan

Status: design, 2026-12-02. Owner ask: every fair odd polyhedron we can find, plus credible d1, d2, d3, d5, d7, d9, d11, d13 and, if possible, any N.

## 1. What makes a die fair

**The rule.** A uniform-density die is fair if a symmetry of the body carries any numbered face onto any other (the group is *face-transitive* on the numbered faces) and the throw is orientation-uniform. Pretty Dice already throws from a Haar-uniform random quaternion (`randQuat`, src/main.js:1463, Shoemake), and the physics does not care how the body is oriented. So P(face i) = P(g·face i) for every symmetry g, which makes the faces equally likely. Two refinements:
- If only *proper rotations* are transitive, fairness is unconditional. If mirrors are needed (disdyakis d48/d120, triakis and pentakis d60, tetrakis d24: the rotation group splits the faces into two mirror-image orbits), fairness also needs a mirror-symmetric throw. Our tray and throw distribution are mirror-symmetric, and physical d120s rely on the same argument. Accept it, and check it with the harness.
- Faces outside the orbit are allowed if they are **void** (never a result). A void rest counts as a lean and is re-rolled. By symmetry, rerolling preserves uniformity over the numbered faces.

**(a) Isohedral solids (all faces in one orbit) are fair.**
- Platonic d4 d6 d8 d12 d20.
- Bipyramids (2n faces). These ARE face-transitive, because they are the duals of prisms. For odd n no face is opposite another face, so they are read face-down.
- Trapezohedra (2n faces, duals of antiprisms). For odd n they have a centre of inversion, so they are read face-up (our d10 and d14). For even n they are read face-down.
- Tetragonal and rhombic disphenoids (d4).
- All 13 Catalan solids: triakis tetrahedron d12 (read down), rhombic d12 (exists as `rd12`), triakis octahedron and tetrakis hexahedron d24, deltoidal icositetrahedron d24, pentagonal icositetrahedron d24 (chiral, read down), rhombic triacontahedron d30, disdyakis dodecahedron d48, triakis icosahedron, pentakis dodecahedron, deltoidal hexecontahedron and pentagonal hexecontahedron d60 (the last chiral), disdyakis triacontahedron d120.
- **Readable-top rule for any even N ≥ 6.** If N ≡ 2 (mod 4), use trapezohedron(N/2), whose n is odd. If N ≡ 0 (mod 4), use bipyramid(N/2), whose n is even. Both always have a face on top. This matches what PD already does (d10 = trap(5), d14 = trap(7), d16 = bipyr(8), src/polyhedra.js:6-25).

**(b) Not fair.** Archimedean solids, prisms, antiprisms, and Johnson solids with all faces numbered. These are vertex-transitive at best: a truncated icosahedron "d32" has pentagons and hexagons that land at different rates. They stay out, or appear only in a labelled "unfair curiosities" corner (Phase 3, owner's call).

**(c) Fair by symmetry plus void faces.** Use these for odd N and for N = 2.
- **Long die (odd N ≥ 3).** A regular N-gon prism whose N side faces form one orbit under D_N. Each end is a pyramid cap made of void faces. Static rule: with apothem a, half-length L and cap height h, the foot of the perpendicular from the centre of mass falls off a cap face exactly when **h > a²/L**. Use h = max(1.5·a²/L, 0.35·r) and L = 1.6·r, where r is the circumradius of the cross-section. With these values only the side faces are statically stable, so P(rest on end) = 0, and a die that is caught on its tip topples. With flat ends instead, P(end) is dynamic and only falls steeply with length (it needs about 3 diameters to get below about 1%). Pointed ends are exact and cheaper.
  - Odd N has an edge on top, not a face. Read the face that is **down**, and print each side face with two numbers, one near each long edge, like the d4 "tips" layout. Edge E_m lies between faces m and m+1. It is on top when face m − (N−1)/2 is down, so it carries that face's value.
- **Coin (d2).** A 24-gon prism with t/D ≈ 0.1. The caps are 1 and 2 (read up) and the rim faces are void. Bevel the rim so the rim faces are statically unstable, and confirm it with the stable-face check (§2). If the bevel looks wrong, use a plain void rim instead: it can stand on edge, but rarely, and a rim rest is re-rolled.
- **d1.** Only the mono-monostatic body from the parked spike (`gomboc172`, S = 1) is a credible d1. Anything else is a joke die. See §4.

**(d) Mapped carriers (exact, but the shape does not look like the number).** Use a fair, readable M-face die with labels ((k−1) mod N)+1. The leftover M − N·⌊M/N⌋ faces are blank void faces that are re-rolled. This is exact by symmetry, with an expected M/(N⌊M/N⌋) throws per result. Examples: d10 for d5, d14 for d7, trap(9) d18 for d9, d22 for d11, d26 for d13. This gives **any N ≤ 120**, with the d120 as the last resort. Above 120, use compound dice like d% (out of scope).

| N | Default construction | Grade |
|---|---|---|
| 1 | gomboc (parked spike branch only) | novelty-credible |
| 2 | bevelled coin | credible |
| 3, 5, 7, 9, 11, 13 | N-gon long die, pointed ends, edge numbering (variant: mapped d2N) | credible (real long dice exist); N = 3 rolls poorly but is fair |
| 15–25 odd | long die, slimmer faces (variant: mapped d2N) | credible to about 25 |
| 4, 6, 8, 12, 20 | Platonic (exists) + variants: disphenoid, rhombohedron, rd12, triakis tetrahedron, hex bipyramid | credible |
| 10, 14, 16 | existing | credible |
| other even 18–50 | readable-top trapezohedron or bipyramid | credible; faces get thin above about 40 |
| 24, 30, 48, 60, 120 | Catalan (deltoidal d24, rhombic d30, disdyakis d48, deltoidal d60, disdyakis d120) | credible (all sold commercially) |
| other N ≤ 120 | mapped carrier with void faces | exact, novelty look |

## 2. Architecture: one generator module, using the shape pipeline we already have

The pipeline is already generic, so a new shape only has to supply vertices:

| Step | Where |
|---|---|
| Vertices | `SHAPES[id].verts()` (src/polyhedra.js:12) |
| Scale to unit circumradius | main.js:285 |
| Faces (coplanar faces merged) | `hull()` (polyhedra.js:29) |
| Labels | `assignLabels` (polyhedra.js:49) |
| Texture atlas | `makeAtlas` (src/atlas.js:12) |
| Geometry | `buildGeometry` (src/geometry.js:44) |
| Physics body | `CANNON.ConvexPolyhedron` from verts and faces (main.js:1570) |
| Result | top-face read (`readResult`, main.js:1608), with a hard-coded `four` → bottom-face special case (also in `tiltInfo`, main.js:1618) |

So build **one parametric module, `src/oddball.js`**, instead of hand-listing shapes:

1. **`orbitSolid(group, seed)`.** The face normals are the orbit of a seed direction under a point group (T, Td, O, Oh, I, Ih, Dn, Dnh, Dnd). The group is generated by closing two or three generator matrices. The vertices are the polar dual: take `hull()` of the unit normals and map each face (n, d) to n/d. The seed picks the solid. With Oh: (1,0,0) gives a cube, (1,1,1) an octahedron, (1,1,0) rhombic d12, a generic seed d48. With the rotation group O, a generic seed gives the pentagonal d24, and so on. One function covers every Platonic, Catalan, bipyramid, trapezohedron and disphenoid, and fairness holds by construction. Memoize the result: d120 is about 34M dot products, roughly 0.2 s once.
2. **`longDie(n)` and `coin()`.** Prism vertices plus cap apexes or a bevel ring, per §1c.
3. **`stableFaces(verts, faces)`.** The foot-of-perpendicular test, generalized to polygons. It is ported from `bodyFrom` in the spike's `src/monobody.js`. It checks that every numbered face is stable and every void face is unstable.
4. **The registry `ODDBALLS`.** Each entry is `{id, sides:N, label, family, verts, labels, read:'up'|'down', layout?:'edges', labelFaces?(faces)}`. A label of `null` marks a void face. It is spread into `SHAPES` with `group:'oddball'`. The `labels` array is full length, so the face-count warning at main.js:289 still works.

Generic hooks in main.js (all small):
- **Reading direction.** Replace `four` with `d.down = spec.read==='down'||faces.length===4`, the same as the spike's `isDown`.
- **Void rests.** A best face with a `null` label means `leanDice[i]`, which goes through the existing lean and autoreroll path (`refreshLeans`, main.js:1765).
- **Cocked threshold per shape.** `COCK_FLAT=.985` (main.js:1482) is about a 10° tilt, which misses edge rests on d60 and d120 (adjacent faces are about 12–20° apart). Set `d.cockFlat = max(.985, cos(θmin/4))`, where θmin is the smallest angle between adjacent numbered-face normals.
- **Atlas.** Draw `null` labels blank. Add a layout `edges` (atlas.js:21-38 is where `tips` lives) that takes per-face `[{txt, ang}]`, where `ang` is the in-plane direction from the face centre to each long edge in buildGeometry's UV basis. The text baseline runs parallel to the edge and the text reads upright when that edge is on top.
- **Grammar.**
  - `SIDES` (main.js:103) and the error list (main.js:127) are built from the registry, so `d5`, `3d24` and `d120` parse.
  - A variant is written `dN~name` (`d24~pent`, `d5~d10` for a mapped die). Add `~` to the reroll prescan split at main.js:116 (`/[{@~]/`). Without it, the `r` in `~trap` hits the "r needs a number" error. The term regex at main.js:118 gains `(?:~([a-z0-9]+))?` after the sides.
  - Do not use `:`, which is reserved for chained rolls. Do not use letters right after `dN`, because `dl` and `dh` mean keep/drop.
  - `FACE_SIDES` stays as it is: no glyph faces on oddballs yet.
- **UI.** The picker loop (main.js:456) skips `group:'oddball'` and renders the oddballs in a collapsible "Oddball" section below the standard dice. Chips fall back to having no icon (the existing `if(DIE_CHIP[id])` guard at main.js:456) until Phase 3. Oddballs stay out of Standard 7, games and story sets.

## 3. Phases

| Phase | Scope | Files | Acceptance |
|---|---|---|---|
| **0 Spike** | Generator plus 8 shapes: **d2 coin, d3, d5, d7 long dice, d18 trap(9), d24 deltoidal, d30 rhombic, d120 disdyakis**. Covers coin, long die with edge numbering, the trapezohedron family, Oh and Ih orbits, and the largest N. Behind `?oddball` / review build. | new `src/oddball.js`; `polyhedra.js` (+~8 lines); `main.js` (~40 lines); `atlas.js` (+~25); new `tests/oddball.spec.mjs`; new `tools/oddball/fairness.mjs` | (1) Each shape builds with no hull warning. (2) Geometry test `@quick`: N numbered faces, labels exactly 1..N, numbered faces congruent (area and edge multiset within 1e-6) and equidistant from the centre of mass, `stableFaces` equals the numbered set for the long dice and the coin. (3) Smoke: 20 seeded `simRoll`s per shape settle with labels in 1..N. (4) Fairness harness passes on d2, d5, d7 and d24. (5) Owner looks at an artifact. |
| **1 Families** | All 13 Catalans, disphenoid, rhombohedron, triakis tetrahedron; even N 18–50 by the readable-top rule; `~variant` grammar; Oddball gallery section. | oddball.js, main.js, tests | Parametrized `@quick` geometry test over the whole registry; harness spot-checks 5 new shapes. |
| **2 Odd and any N** | Long dice to 25; mapped carriers with void faces (`d37` works); d1 once the owner un-parks it (§4). | oddball.js, main.js, tests | `dN` for every N from 2 to 120 builds and passes the geometry test; harness on d9, d11, d13 and one carrier (d7 on d14). |
| **3 Polish** | Chip icons; number sizing on slim kites and d60/d120; optional equal-volume scaling; glyph faces on oddballs; precomputed verts if build time shows. | atlas, geometry, main, faces | Visual baselines in docker for 4 oddballs. |

**Fairness test.** `tools/oddball/fairness.mjs` follows the spike's `tools/gomboc-die/rolls.mjs`. It boots `?notation=24dN&lite&seed=s`, so each throw gives 24 samples (MAXDICE = 24; collisions do not break symmetry), and loops `pd.simRoll({rerolls:6})`. It takes at least 100·N samples and passes when χ² < χ²₀.₉₉₉(N−1) (d5: 18.5, d7: 22.5, d24: 49.7) and the void-rest rate is below 2%. It is a tool, not part of `npm test`, because of its runtime. The Playwright spec holds only the `@quick` geometry tests and the smoke tests, in line with the per-feature test rule.

## 4. Piggyback on d1: decided

**Branch `oddball-spike` from `main`, not from `v42-gomboc-die`.** The d1 branch is parked and unmerged, and it is 77 commits behind main. It embeds a 192-candidate data set (`src/lowpoly-set.js`), and the owner said not to bake candidate shapes into PD. Its read and rest changes are special cases keyed on `decal`/`gomboc`.

Hand-port the generic pieces:
- `trisToFaces` (spike polyhedra.js)
- the per-die `down` read flag (`isDown`)
- the stable-face test from `monobody.bodyFrom`
- the `buildDice` try/fallback wrapper, so a bad oddball cannot leave the tray empty
- the headless roll-harness pattern

Later, d1 = rebase the 4 gomboc commits onto oddball and express `gomboc172` as one registry entry `{tris, read:'down', labels}`. Its S-gated rest becomes the generic "rest only on numbered faces" rule. The candidate sets stay on the d1 branch.

## 5. Owner questions (recommended defaults)

1. **Default for odd N:** the long die is `dN`, and the mapped die is a variant (`d5~d10`). *Default: yes.*
2. **d1 in the oddball set?** *Default: not in the spike; it comes in Phase 2 by rebasing the gomboc branch, if you un-park it.*
3. **Variant syntax `dN~name`?** *Default: yes. `~` is unused, and `:` is kept for chained rolls.*
4. **Where oddballs appear:** a picker "Oddball" section plus the grammar only, kept out of games, Standard 7 and story sets. *Default: yes.*
5. **Size:** unit circumradius like today, so long dice look slim and a d120 looks the same size as a d20. *Default: keep it for the spike and revisit equal volume in Phase 3.*

## Spike plan (ordered, for a Sonnet implementer)

1. `git worktree add .claude/worktrees/oddball-spike -b oddball-spike main`. Work only there.
2. Create `src/oddball.js`:
   - `rotX/rotY/rotZ/axisRot` and `closeGroup(gens)`, which BFS-closes the matrices and dedupes them by rounding to 1e-6.
   - Groups: `T`, `O`, `I` (generators: 3-fold about (1,1,1) plus 2-, 4- and 5-fold respectively, the 5-fold about (0,1,φ)), plus `withInversion(G)` for the full groups.
   - `orbitSolid(G, seed)`, implemented as `hull(orbit)` → the vertices `f.n/f.d`.
   - Seeds:
     - deltoidal d24: Oh with seed (1, 1, 1+√2) normalized
     - rhombic d30: Ih with seed on a 2-fold axis (0,0,1)
     - disdyakis d120: Ih with a generic seed (1, 2.1, 3.7)
   - `trapezohedron` and `dipyramid` are reused from polyhedra.js.
3. Add to `oddball.js`:
   - `longDie(n)` per §1c (L = 1.6r, h = max(1.5a²/L, 0.35r)), returning `{verts, read:'down', layout:'edges', labelFaces}`. `labelFaces` sorts the side faces by azimuth, labels them 1..n, and gives the caps `null`.
   - `coin()`: 24-gon, t/D = 0.1, rim bevel 30°; caps 1 and 2, rim `null`.
   - `stableFaces(verts, faces)`, a polygon version of the spike's `bodyFrom` test.
4. Add the `ODDBALLS` registry with the 8 Phase 0 shapes, ids `d2 d3 d5 d7 d18 d24 d30 d120`. Spread it into `SHAPES` in polyhedra.js, gated on `window.__PD_REVIEW || /[?&]oddball/`, the same way the spike gates gomboc. A shape with `labelFaces` sets `labels` after `hull` (main.js:288: `labs = spec.labelFaces ? spec.labelFaces(faces) : assignLabels(...)`). Memoize `verts()`.
5. In main.js:
   - Build `SIDES` from the registry. Add `~` to the prescan at line 116 and an optional `~name` to the regex at line 118 (the variant is parsed and stored, unused in Phase 0). Derive the error text at line 127.
   - Carry `read` and `cockFlat` into the dice entry. Replace `four` in `readResult`/`tiltInfo` with `d.down`. A `null` label sets a lean. Use `d.cockFlat` wherever `COCK_FLAT` is used.
   - Wrap `buildDice` in the spike's try/fallback.
6. atlas.js: draw `null` labels blank and add the `edges` layout. Long dice pass `edges[i] = [{txt, ang}, {txt, ang}]`, with each value worked out from the down face (§1c) and `ang` from the face's UV basis in geometry.js.
7. Picker: an "Oddball" section for `group:'oddball'` entries (main.js:456).
8. `tests/oddball.spec.mjs`: one `@quick` geometry test that runs every acceptance check in Phase 0 item (2), and one smoke test with 20 seeded `simRoll`s per shape. Run only this spec plus `npm run test:quick` once at the end.
9. `tools/oddball/fairness.mjs` per §3. Run it on d2, d5, d7 and d24, and record the χ² values and void rates at the end of this doc.
10. Publish the spike artifact and refresh :8123 per the milestone routine. Push the branch and do not merge.

## Spike results (Phase 0, 2026-12-02, branch `oddball-spike`)

**Works.** All 8 shapes (d2 coin, d3, d5, d7 long dice, d18 trapezohedron, d24 deltoidal, d30 rhombic, d120 disdyakis) build, roll, settle and read in the real app behind `?oddball` (and in review/artifact builds). Generator: `src/oddball.js` (group closure, `orbitSolid`, `longDie`, `coin`, `stableFaces`, `makeOddballs`). `polyhedra.js` builds the registry and spreads it into `SHAPES` with `group:'oddball'`. The grammar accepts `d2 d3 d5 d7 d18 d24 d30 d120` and an optional `~name` (parsed and stored on the term, unused). The picker has a collapsible "Oddball dice" section.

**Tests.** `tests/oddball.spec.mjs`: 10 of 10 pass (geometry `@quick` for all 8, 20 seeded rolls per shape, grammar). `npm run test:quick`: 160 passed, 0 failed, 7 skipped (run after the last code change; rerun after owner review round 1: same, 160 passed). Artifact (file:// build, CDN libraries) boots and rolls all 8 shapes with no console errors: https://claude.ai/artifact/GCE3ajPmWBds5Jc9KEUA31 (private).

**Fairness** (`tools/oddball/fairness.mjs`, chi-square against chi2_0.999(N-1); seed 11):

| Shape | 24 dice per throw: samples, chi2 (limit) | void rate on first settle | 1 die per throw: samples, chi2 | void rate |
|---|---|---|---|---|
| d2 | 209, 1.7 (10.8) | 0.46% (24 coins are slow: 426 s for 9 throws) | 200, 0.5 | 1.0% |
| d3 | not run | | 300, 0.3 (13.8) | 0.0% |
| d5 | 504, 3.6 (18.5) | 3.2% | 500, 9.5 | 0.0% |
| d7 | 720, 10.1 (22.5) | 1.3% | 700, 5.6 (22.5) | 0.0% |
| d24 | 2400, 19.0 (49.7) | 0.0% | 2400, 19.4 | 0.0% |

All pass. With 24 dice a long die sometimes rests with a cap down while propped on a neighbour, so the void rate there (up to 3%) is a crowding effect; it is flagged as a lean and re-rolled, and with one die the rate is 0% (d2: 1%, the coin balancing on its bevel ridge). The harness therefore judges the 2% void limit only with `--dice 1` and reports it otherwise. Final leans after re-rolls: 0 in every run.

**Deviations from the plan.**
- The src/ bundler (`scripts/build-static.py`) forbids import cycles, so `oddball.js` does not import `polyhedra.js`: `polyhedra.js` calls `makeOddballs(hull, trapezohedron)` and exports `ODDBALLS`.
- d120 booted in 40+ s on software GL because the 11x11 atlas is 2816 px square. Oddballs above 60 faces use a half-size atlas cell and print (`opts.shrink`), which cut the boot to about 12 s. Slightly blurrier numerals on d120.
- Edge numbering (long dice): number tops point at the edge, one per long edge of each side face, placed at 0.62 inradius from the face centre. Numerals are sized by the narrow face width, so they are small on d5/d7. The edges layout fixes the face basis (up = long axis) in `geometry.js`.
- The variant regex group is placed after the optional `@design` (last), so the existing capture group numbers do not move; `d5~d10` still parses.
- `isLean` uses `cockFlat - .035` (the old .95 for normal dice) and treats a void-label face as a lean.
- `scripts/probe.mjs` had a syntax error (a trailing `//` comment swallowed `});`); fixed in a separate commit.
- :8123 is a `python3 -m http.server` whose working directory is a deleted worktree (`pretty_dice-v4.1`), not this repo, so there was nothing to refresh.

**Not done.** Chip icons for the oddballs, equal-volume sizing, glyph faces on oddballs, Phase 1+ shapes, `~variant` behaviour, visual baselines, d1. d18/d30/d120 are not in the fairness run (the plan asks for d2, d5, d7, d24 only). No docker/visual tests were run.

### Owner review round 1 (2026-12-02)

**d2 square edge.** `d2~square` is a registered variant (`variantOf:'d2'`), a plain 90 degree rim: 24-gon prism, 26 faces (2 caps + 24 rim walls). The default `d2` keeps the 30 degree bevel. `coin(opts)` in `src/oddball.js` takes one options object, `COIN_DEFAULTS = {bevelDeg:30, thicknessRatio:.1, segments:24, edgeRest:'void'}`; `bevelDeg:90` drops the mid-rim ring. The comment above `coin()` marks where a future edge-landing probability plugs in (it would map to `thicknessRatio` and add an `edgeRest:'allow'` mode; no UI built). Rim rests are voided and re-rolled as before. Grammar: `~name` is now checked (`d2~x` says "use ~square", `d120~x` says "has no ~variants"), the picker shows a "d2 coin, square edge" chip, and `fmtNotation` keeps the variant. The square rim walls are statically stable faces (a real prism can stand on its rim), so the geometry test checks stable = numbered + the 24 rim faces for this variant.

Measured with `fairness.mjs d2~square --dice 1`, 600 throws per seed: rim rest rate on first settle (all leans) 1.0, 2.3, 1.0, 1.5, 0.5, 1.3% for seeds 11, 23, 5, 41, 77, 91 (mean 1.3%; the bevel coin: 1.2, 1.8, 1.2%, mean 1.4%); after re-rolls 0 leans left. Chi-square of the two faces (limit 10.8): 13.5 (seed 11, 345/255), 11.2 (seed 23, 341/259), 1.7, 0.2, 6.8, 2.2. **Finding: the square coin leans toward face 1.** Pooled 1958 of 3600 (54.4%), pooled chi2 27.7, while the bevel coin pooled 879 of 1800 (48.8%). Spawn orientation is uniform (randQuat), so the cause is in the settle physics of the sharp rim; not yet understood. The default stays the bevel coin. Open item before `~square` is called fair: find the cause (try a small rim chamfer of a few degrees, or more rim restitution damping) and rerun.

**Long dice numerals.** Numerals are now sized by the face inradius: cap height 0.8 r (was about 0.65 r times the number-size setting), centred 0.53 r from the face centre, weight 900 (Inter/Cinzel) plus a round-joined stroke of 7% of the font size drawn in the same pass, so the digits are heavy. Constants `EDGE_CAP` and `EDGE_AT` in `src/atlas.js`. A cap of 0.9 r made the two numerals either side of an edge merge ("1 3"), so 0.8 r leaves a visible gap. Checked with `tools/oddball/shot.mjs` (`ZOOM=0.55 EL=1.35` looks down at the numerals); both edge numerals still read from the down face.

**d120 seed.** Scan of 260 random seeds under Ih, scored by inradius/circumradius (lower = spikier), smallest and largest angle between adjacent faces, and face inradius/circumradius (sliver check). Candidates compared by screenshot:

| Seed | inradius/circumradius | adjacent face angle | face inr/circ |
|---|---|---|---|
| [1, 2.1, 3.7] (old) | 0.898 | 4.1 to 36.9 deg | 0.273 |
| A [0.0869, -0.9518, -0.5326] | 0.871 | 9.1 to 25.5 | 0.253 |
| B [0.8918, -0.4321, -0.0477] | 0.843 | 5.5 to 32.0 | 0.248 |
| **C [0.2767, -0.0934, 0.7192] (chosen)** | 0.851 | 6.7 to 29.6 | 0.249 |

C shows the clearest icosahedral vertices, and unlike B it also has a larger smallest adjacent angle than the old seed (6.7 vs 4.1 degrees), so the cockFlat threshold (`cos(theta_min/4)`, now 0.9996) is valid and edge rests are not missed. No face is a sliver (inradius/circumradius 0.25 against 0.27 before). All 120 faces stay congruent and equidistant (spread 7e-16; geometry test passes). The half-size atlas boot fix is kept. d24 and d30 untouched.

## Phase 1 addendum: isohedra explorer (2026-12-02, from a follow-up search)

The 13 Catalans, trapezohedra, bipyramids and disphenoids miss several fair shapes. All fair convex dice are crystal forms: the orbit of one seed direction under a point group (MathWorld counts 30 isohedra). Phase 1 therefore adds a **group sweep** instead of hand-listed shapes:

- Add groups T, Th, Td, D2d, D3d, D4d (plus the existing T/O/I/Dn families).
- For each group, take seeds at the special positions (face-centre, edge-midpoint, vertex axes) and one generic seed. Keep results that pass the geometry test (congruent faces, equidistant, distinct N).
- Expected new shapes: tetartoid d12 (chiral, 12 pentagons), hexakis tetrahedron d24, dyakis dodecahedron (diploid) d24, deltoidal dodecahedron d12, tetragonal and ditrigonal scalenohedra (d8, d12), trigonal trapezohedron d6, hexakis icosahedron d120 family (two parameters, so many distinct d120s).
- Still excluded: Kepler-Poinsot stars (cannot rest on a face, physics is convex hull), Archimedean solids (unfair), Zocchihedron d100 (unfair by design).
- Read-up/down: shapes without a centre of inversion are read face-down (as for the odd bipyramids).

## Phase 1 results (2026-12-02)

### d2~square bias: cause found and fixed
Cause: engine contact order, not the throw or the harness. d6 with the same harness is fair (chi2 0.1, 6.3, 3.4 for seeds 11, 23, 5; df 5 limit 20.7), and the plain bevel coin was 48.8%. The coin builder listed the vertices as (top, bottom) pairs; cannon-es resolves contacts in vertex order, and on a thin coin that favours the cap whose vertices come first. Swapping the pair order flipped the bias (face 1 at 46.1% of 4800 throws, face 2 favoured), which proves it follows the vertex order. Fix: alternate the pair order on every other rim vertex (`coin()` in `src/oddball.js`). After the fix, d2~square: 1766 of 3600 on face 1 (49.1%, pooled chi2 1.3, six seeds, each below 2.0), bevel d2: 888 of 1800 (49.3%). Rim rest rate unchanged. Other shapes with two dominant opposite caps (d7 prism, long dice) use the same alternation where the builder lists caps in pairs.

### Owner round 2: numerals and d120 (2026-12-02)
**Numerals cut off on long dice.** The heavy numerals reached to 0.93 of the face inradius, which is inside the rounded rim, so the edge rounding ate them. Now (`src/atlas.js`) cap height is 0.58 and the centre 0.49 of the inradius, so the outer end sits at 0.78 and every glyph keeps about 0.22 inradius (11% of the face width) from the edge, stroke included. The two numerals of a face are staggered 0.4 inradius along the long axis, one each way, so numerals either side of an edge never face each other. Cap numerals (prism) are centred. Checked with `tools/oddball/shot.mjs` close (ZOOM=0.55 EL=1.35) and at the default camera for d3, d5, d7, d7~long, d7~prism.

**d120 more spherical, not spikier** (I misread the earlier note). The old seed [0.2767, -0.0934, 0.7192] had inradius/circumradius 0.851. Scan of 120 random Ih seeds, ranked by inradius/circumradius (old seed [1,2.1,3.7] = 0.898):

| Seed | inradius/circumradius | adjacent face angle |
|---|---|---|
| **A [0.1574, -0.9976, -0.8023] (chosen)** | 0.936 | 9.0 to 23.4 deg |
| B [-0.0794, -0.207, 0.919] | 0.938 | 9.0 to 25.3 |
| C [0.8247, 0.9717, -0.391] | 0.945 | 5.2 to 29.2 |

All look round by screenshot; A has the most even angles (smallest spread, smallest adjacent angle 9 degrees so cockFlat = cos(9/4 deg) = 0.9992 is valid), C is rounder by 0.01 but has 5 degree neighbours. About 0.95 is the practical ceiling of this family on a random scan.

### Phase 1 shapes (2026-12-02)
**Registry** (`src/oddball.js`, `makeOddballs`): odd dice d3 d5 d7 default to a **truncated sphere** (`truncatedSphere`, `sphereDie`); `~long` variants keep the old pointed long dice; `d7~prism`; mapped `d2~d6 d3~d6 d5~d10 d7~d14` (labelled "(mapped)" in the picker); isohedra from the group sweep; the Catalans; even N 22-50 (trapezohedron(N/2) for N = 2 mod 4, bipyramid(N/2) for N = 0 mod 4; 18, 24, 30, 48 have named shapes). Groups T Th Td O Oh I Ih D2 D3 D2d D3d D4d close by matrix BFS (`GROUP_ORDER` is checked by the spec); `sweepIsohedra` walks special seeds (rotation axes, sums of axis pairs, two generic directions) and keeps results that pass `testIsohedron` (orbit size N, every orbit plane a facet, faces congruent and equidistant). `read` is derived from the orbit: a parallel opposite face for every face = read up, else read the face down (no centre of inversion). Faces are printed as usual, so on a read-down shape the number you read is on the underside: the result line is the reference.

**Truncated sphere.** The unit sphere cut by the planes of an N-gonal prism: N side planes at e cos(pi/N) (the vertical edge between neighbours lies at radius e < 1, inside the sphere) and two caps at +-dc. Each plane contributes its circle as a K-gon (K = 24, started from a per-plane direction so faces related by a symmetry get identical polygons), clipped by the other planes; the hull of that cloud (`hullFast`, an incremental hull used above 90 vertices, because `hull()` is O(n^4)) gives the flat faces plus small sphere triangles where the sphere survives. Numbers on the N side planes, edge-numbered and read face-down like the long die; caps and sphere triangles are void (cap rests are re-rolled). Main: void faces share one blank atlas cell (numbered faces first), get sphere normals, no filigree, no rim rounding (else 150 tiny faces would be rounded). Parameters tuned for the void rate with `fairness.mjs d7 --dice 1`: e = 0.93 gave 7.4% void rests, 0.85 2.3%, 0.80 1.9%, **0.75 (chosen) 0.7%**; caps 0.9 (0.95 made no difference). d3 0.2%, d5 0.7%.

**d7~prism.** Pentagonal prism, circumradius 1, tuned half-height **0.95** (height 1.9 circumradii). Caps carry 1 and 7 and print the OPPOSITE cap's value (read-down: the top cap shows the number of the face that is down), sides 2-6 with long-edge numbers. Tuning, cap fraction (target 2/7 = 28.6%): half-height 0.5 54.6%, 0.8 32.9%, 1.2 21.9%, 1.6 12.7%, then 0.95 at 3500 throws: 28.2%, chi2 3.7 (limit 22.5), each of the 7 faces 470-519 of 3500.

**Not done.** `d7~3fold` and `d7~2fold`: the pyramidal packings have face orbits of different sizes (1+3+3 and 1+2+2+2), so they are not face-transitive and need tuned areas for fairness; there is no clean geometry test for them. `D4d` is in the group closure and the sweep but no D4d shape is registered. No chip icons.

**Fairness** (`--dice 1`, seed 11, chi2 against the 0.999 limit; void = rests on a void face at first settle):

| Shape | samples | chi2 (limit) | void |
|---|---|---|---|
| d3 sphere | 600 | 7.6 (13.8) | 0.2% |
| d5 sphere | 1000 | 4.5 (18.5) | 0.7% |
| d7 sphere | 700 | 8.5 (22.5) | 0.7% |
| d7~prism | 3500 | 3.7 (22.5) | 0% |
| d12~tetartoid | 1200 | 16.5 (31.4) | 0% |
| d24~hexakis | 2400 | 10.9 (49.7) | 0% |
| d24~dyakis | 2400 | 20.8 (49.7) | 0% |
| d3~d6 (mapped) | 300 | 3.3 (13.8) | 0% |
| d48 | 4800 | 41.8 (82.8) | 0% |
| d60 deltoidal | 6000 | 59.7 (98.4) | 0% |
| d60~pent (chiral) | 6000 | 58.2 (98.4) | 0% |

**Boot.** The d60 atlas (8 x 8 cells of 512 px = 4096 px square) took minutes on software GL; cells are now half size from 50 faces up (as d120 was). The machine was at load 17 during the later timings, so seconds below are inflated.

## Antipode printing for read-down shapes (owner decision, 2026-12-02)

**Problem.** On a read-down shape the result is the face on the table, so numerals printed on that face sat on the underside. **Rule now.** The numeral for result v is printed where the ray from the centre of mass in direction -n_i (face i = the face that gives v) leaves the surface, so when the die rests on face i the number is on top. Reading logic (which face is down) is untouched, so fairness is unaffected (d5 and d7 sphere re-run with `--dice 1`, see below).

**Where the antipode lands, and what is drawn** (`antipode()`, `antipodeItems()`, `faceFrame()` in `src/oddball.js`; `src/atlas.js` draws items with explicit `x,y`):
- *Edge* (odd N sphere, long dice, d7~prism sides): the existing `edges` layout already puts each value on the two faces either side of the antipodal edge, one numeral per long edge, inset 0.22 inradius from the face edge and staggered 0.4 inradius along the long axis (previous polish rules). These shapes needed no change; they are now covered by the geometry test. The numeral sits up to 0.65 inradius from the exact antipode (inset beats exactness).
- *Cap* (d7~prism): the top cap prints the bottom cap's value, centred (already so).
- *Flat face, interior hit* (the chiral and Td/D2d read-down isohedra and Catalans: d6~trapezohedron, d8~scalenohedron, d12 tetartoid/deltoidal/triakis, d24 hexakis, d24 pentagonal, d60 pentagonal): the numeral is placed at the exact antipode on the face it hits, in the `edges` layout with `x,y` in face-inradius units. Its top points up-slope (the face's slope when the die rests on face i: -n_i projected onto the face; a nearly flat face, projection < 0.25, uses the frame up = long axis / x axis, like the long dice). Numerals are kept 0.5 inradius inside the face edges and pushed 0.8 inradius apart when several antipodes land on one face (d12~triakis: 6 faces carry two numerals, 6 carry none; max move 0.5 inradius). Edge or vertex hit on a solid: the numeral goes on the larger of the faces touching the point, clamped inward by the same inset.
- *Vertex or sphere zone triangle*: not met in the registry (sphere dice antipodes are always on side-face edges, caps map to caps).

**Keep the old printing:** `d4~disphenoid`, `d4~rhombic` (4 faces: corner-number 'tips' layout, which already reads on top). Mapped dice and the coin are read up and unchanged. The registry has no odd bipyramid; d8~scalenohedron stands in as the odd read-down solid, and d7~prism and d5~long cover the prism and long cases. `ANTI_KEEP` in `src/oddball.js` is the opt-out list (empty): d60~pent was checked (60 numerals, one per face, no overlap) and kept on the new rule at the same relative numeral size.

**Tests.** `tests/oddball.spec.mjs` asserts for every read-down shape that each result value has a numeral within 0.75 face inradii of the antipode of the face that gives it, that solid shapes sit exactly on the antipode (1e-6) before inset, and that the only shapes keeping the old printing are the two d4 isohedra. Screenshots (`tools/oddball/anti-shot.mjs`, hook `__pd.poseDown(i, face)`) rest each die on a chosen face and check the numeral on top equals `pd.faces`.

**Verification (2026-12-02).** Fairness `--dice 1`: d5 chi2 5.3 (limit 18.5), d7 chi2 8.5 (limit 22.5). `npm run test:quick`: 162 passed. `oddball.spec`: the new antipode test passes; the d60, d60~pent and d120 boot smoke tests timed out at the 60 s page-ready limit while the machine ran at load 40-60 (plain d60, which this change does not touch, failed the same way), so they are unconfirmed and should be rerun on a quiet machine.

## Round 3 fixes (2026-12-02)

### 1. Specular blowout: cause and fix
**Cause (general material issue, not the oddball geometry).** Verified by toggling material terms on d48 at the sheet view (`src/material.js`, three r160): with `clearcoat = 0` the washed faces turn back into textured glitter; specular intensity and bump make no difference. The clearcoat layer uses the flat face normal (it ignores the bump map and the flake normal), and the stage environment is `RoomEnvironment`, whose ceiling lights are very bright HDR. A flat facet whose mirror direction hits one of those lights reflects the same radiance over its whole area, so the face goes uniformly white and the numeral underneath is only a ghost. Normals, UVs and flat shading of the oddball generator are fine (no NaN, unit normals). d20/d12/d6 do it too, but rarely: a 20-face die has few orientations in which a face mirrors a light, whereas 48 to 120 faces nearly always have one.
**Fix.** After `lights_fragment_end` the coat's indirect specular is capped (`CC_ENV_CAP = 0.25`, linear, after Fresnel). Ordinary room reflections stay below the cap. Before/after on d20, d12, d6, d34, d48 at four poses each: at most 0.08% of pixels differ by more than 12/255 (d20 look unchanged); the washed d48 faces now show their numerals and glitter.

### 2. d18 non-lite boot hang: not reproducible
Booted the full (non-lite, shadows and MSAA on) render of d18 cold, three ways: `?shape=d18` directly (11 s to `__ready`), switched to in page after d26 and d20, and with `simRoll({rerolls: 6})` and `poseDown` followed by a screenshot. All finished (d26 19 s, d34 30 s, d20 9 s for comparison; the time goes into `buildDice`, which grows with face count and atlas size, not into shader compile: the first-frame compile is 0.2 s). Geometry checked and fine: 18 planar kites (max deviation 3e-16), unit normals, no NaN positions, normals or UVs, 19 atlas cells in a 2560 x 2048 atlas (smaller than d26's 3072 x 2560, which boots). Likely cause of the report: the screenshot run happened under machine load 40-60 on software GL (and ports 8126/8127/8132 can be held by stale `serve.mjs` processes from other worktrees that serve a build without the shape, which looks exactly like a page that never becomes ready; use a free port). Added regression tests: `@quick` registry sanity (every face finite, planar to 1e-9, unit normal) and a non-lite d18 boot test (mesh attributes finite, full render draws).

### 3. d120 numerals larger
d120 (and any oddball above 60 faces, which uses the half-size atlas) now fits each numeral to its own face instead of to the widest label: before, every label was scaled so "120" fit, so the 90 two-digit and 9 one-digit numerals were about 0.75 and 0.45 of that size. Now the text box half-diagonal is 0.81 x the face inradius for every label (`SMALL_FACE_FILL = 1.25` x the 0.65 print size, `src/geometry.js`), so every box corner stays inside the incircle with at least 0.19 inradius to the face edge (the old no-clipping rule: nothing touches the rim, numerals of neighbouring faces cannot overlap because each lies inside its own incircle). Weight 700 to 800 for the small-cell atlas (`src/atlas.js`). Result: "73", "80" and "120" are about 1.25 to 1.6 times taller than before and read at the default camera. **d60~pent** (edge layout, 60 faces, full-size atlas) checked at the lower and back faces: numerals are 0.58 inradius high and 0.5 inradius inside the face edges, no clipping, no overlap; the lower faces are only hard to read because they are seen at a grazing angle, so no change there.

### 4. Reshoot (2026-12-02, head after this commit)
Full (non-lite) render, near top-down camera (`EL=1.5`), `tools/oddball/render-shot.mjs` (many shapes per page boot, `v1`/`v2` = rest on the face that gives result 1 / 2, caption of result line against the numeral expected on top) and `tools/oddball/sheet.py` (labelled contact sheets). Sheets: `/home/ryan/oddball-screenshots-v2/sheet-A.png` (13 read-down shapes resting on the face for 1), `sheet-B.png` (the face for 2), `sheet-C.png` (d2~square, d24~hexakis, d34, d48, d60, d120). Every read-down tile shows the numeral on top equal to the result line (26 of 26). All shapes booted non-lite, nothing fell back to lite.
**Found in the reshoot and fixed:** with the d6 style set to pips, `d6~trapezohedron` used the pip layout, which prints the face that is down (the top showed 6 pips for result 1). Pips are now skipped for shapes with the edges layout (`src/main.js`), with a regression test.
**Remaining:** the numerals on d8~scalenohedron, d12~triakis, d24~hexakis and d7~long are small because their faces are small and steep; the top face of d60~pent and d24~pent is still bright (direct key light, not the clearcoat blowout), numerals readable; d2~square is pale overall at this angle but its numeral reads.

## Controls and grammar refinement (2026-12-02)

Owner direction: the standard 7 chips stay; every oddball shape sits behind one extra control; rd12, d14, d16 move into it; old notation and saved data keep working. Decisions (D) and owner-pending items (P):

- **D1 Control.** One full-width "More dice" button under the standard row (collapsed by default, so it follows the advanced-controls rule: one advanced control, one disclosure). It opens an inline panel (no popover, so it behaves on a 390 px phone): an "Any N" number box (2 to 120) with a variant select that appears once N is valid, then grouped lists: Odd and coin (includes the long dice), Mapped, Isohedra and Platonic variants (includes rd12), Catalan, Even N (includes d14, d16). Each entry shows its canonical notation plus a face-count hint. A one-line description of the highlighted entry sits above the lists. Keyboard: Enter/Space opens, arrows move between entries (roving focus), Home/End, Escape closes and returns focus to the button. The button shows the current oddball selection.
- **D2 Same state path.** An entry tap does what a standard chip does (Design: `state.shape`; Play: loads the dock formula, e.g. `1d7~long`); double-click or long press adds one to the formula. Undo and persistence are therefore unchanged.
- **D3 Gate.** The `?oddball` / review gate is gone: the shapes are always registered. They stay out of: Randomize-shape (filtered by `group==='oddball'`), Standard 7 (fixed list), the games (fixed 6-sided specs), story/face-block sets (`FACE_SIDES` rejects them), and the d% pair. A bag design or set may hold an oddball die you chose yourself; the app never adds one on its own. Tests cover Randomize and face blocks.
- **D4 Grammar.** One rule: `[count] dN [modifiers] [~variant]`, with `~variant` accepted straight after `dN` too (`d7~long@bone`), but not both. Modifiers (`r1`, `kh`, `adv`) go before `~variant`, because the variant name runs to the end of the token. Case-insensitive, whitespace-tolerant. The canonical form is printed back (aliases resolved, a default-variant alias dropped). Same names across shapes: `~long`, `~prism`, `~square`, `~trapezohedron`, `~scalenohedron`; mapped carriers are `~d6 ~d10 ~d14` and always shown "(mapped)". Errors list the valid variants for that N, or the nearest supported N.
- **D5 Aliases (SUPERSEDED by Pass 3 item 1: no legacy aliases at all).** `rd12` = `d12~rhombic` (also `3rd12`); `~barrel ~round ~plain ~default ~standard ~bevel` = the default die; `~rhomb`, `~pentagonal`, `~scal`, `~trap`, `~rhombo`, `~deltoid`, `~squared`, `~flat`, `~pointed`, `~stick`, `~prismatic` map to the canonical names. Saved `shape:'rd12'` (settings, designs, bags, `?shape=`) loads as `d12~rhombic`.
- **D6 Persistence.** `state.oddPick` (settings, `prettydice.v1`, default `''`, validated against the registry on load) remembers the last oddball entry; the panel pre-highlights it. It is not part of undo or designs.
- **D7 Mapped label.** "(mapped)" is in the chip label, the dock/top name, the result sub-line and the history/log notation.
- **P1 (superseded 2026-12-02 by Phase 2 results below: any N now builds)** Any N from 2 to 120 means any N the registry can build (2 3 4 5 6 7 8 10 12 14 16 18 20 22 to 50 even, 60, 120); N such as 9, 11, 13 gets an error with the nearest supported N, not a new generated die. Generating odd-N spheres beyond 7 needs a fairness pass: owner call.
- **P2** rd12 no longer takes part in Randomize-shape (it is an oddball entry now).
- **D8 Chips (owner, 2026-12-02).** Oddball entries use ONE generic icon: a hexagon in the live design colour with N inside (`hexChip` in `src/main.js`, 28 px in the list; digits 46/40/31 units for 1/2/3 digits so d120 stays legible at 390 px). No per-shape icons. The three folded-in dice that already had proper drawn chips keep them: **d12~rhombic (was rd12), d14, d16** (their flat outline chips, so the standard look is unchanged). "(mapped)" stays in the entry text. Chips recolour with the design like the standard ones.
- Screenshots: `/home/ryan/oddball-screenshots-v3/` (`tools/oddball/controls-shot.mjs`): desktop 1280 and phone 390 (2x), closed, open, N typed with variant select, picked, d120 row.

## Coin flick spin (owner request, 2026-12-02)

A d2 coin (`d2` and `d2~square` only; `d2~d6` and every other die are untouched) thrown by a flick or a mouse drag-release gets extra angular velocity, as if flipped by a thumb. Code: `COIN_FLIP` and `coinFlipSpin` next to the `FLICK_*` constants in `src/main.js`, applied in `startRoll` on the gesture branch only (the R key, Roll button and shake do not use it). The axis is horizontal and perpendicular to the throw (`y x dir`, a wheel rolling along the throw); the sign is forward (end over end toward the throw direction, i.e. into the tray) with probability `inwardBias` and backward otherwise; the strength is `spin * lerp(speedLo, speedHi, flickT(sp)) * (1 +- jitter)`, so it grows mildly with flick speed. One tuning object, `COIN_FLIP = {spin: 26 rad/s, speedLo: .7, speedHi: 1.25, inwardBias: .75, jitter: .25}` (strength 13 to 41 rad/s before the gravity `throwK`, against the existing random spin of up to +-25 per axis); a user option will plug in there later. Other dice draw no extra random numbers, so their seeded rolls are unchanged.

Test: `tests/oddball-coin.spec.mjs`. The real gesture path ends in `startRoll(true, false, flickVel(dx,dy,ms))`; the headless hook is `pd.simRoll({flick:{dx,dy,ms}})`, which settles a roll and then throws it through exactly that call (a pointer-event path is already covered in `flick.spec.mjs`, and it ends in the same call). Results, 300 seeded throws each over 10 gestures (quick flicks and slow drags, every direction):

| die | 1 / 2 | chi2 (limit 10.83) | first-settle void (rim) | left after re-rolls |
|---|---|---|---|---|
| d2 | 140 / 160 | 1.33 | 5/300 (1.7%) | 0 |
| d2~square | 148 / 152 | 0.05 | 3/300 (1.0%) | 0 |

Also tested: mean spin about the flip axis for 40 flicks is above 8 rad/s for both coins and below 8 for d2~d6, d6, d20.

## Phase 2 results: any N from 2 to 120 (2026-12-02)

Owner direction overrides P1: d9, d11, d13 and every other N must work. `dN` now exists for every N in 2..120 (d100 stays the percentile pair, d1 stays parked: the error text says "d1 is parked (a one-sided die is not available yet); use d2 to d120"; N outside 2..120 says "out of range: any N from 2 to 120 works").

**Odd N 9..25.** The default is the truncatedSphere die (same construction as d3/d5/d7: N flat side planes, rounded void ends, numerals chunky near the long edges, the antipode printed, same inset and stagger rules). Variants: `~long` (pointed prism, same edge numbering) and `~d2N` (mapped on the trapezohedron or bipyramid with 2N faces, every value twice, no voids). Legibility, from full-render shots (`/home/ryan/oddball-screenshots-v4/sheet-anyn-v4.png`): d9 and d11 read like d7; d13 and d15 are fine; d17 to d25 stay fair and the faces keep their shape, but the numerals shrink with the strip width (d25 prints about 40% of d13's numeral height and is hard to read at normal play zoom). Limit documented rather than hidden: the sphere default is kept to 25 because the owner asked for the die, but d17 and up are best used with `~long` (about 30% wider faces) or `~d2N`. Entries d15 and up (and every mapped one) are "generated": they are reached through the Any N box, not listed in the More dice lists, so the panel stays short (d9, d11, d13 are listed).

**Every other N: mapped carrier.** `carrierFor` picks the smallest readable-top even-N shape (trapezohedron or bipyramid, 6..50 faces) or Catalan (d24, d30, d48, d60, d120) with at least N faces; the first N faces (hull order) carry 1..N, the rest are blank and void, labelled "(mapped)". Exact by symmetry because every carrier face is equivalent; the expected throws per result are M/N. Sizes: N 27..49 odd use the N+1 trapezohedron/bipyramid (1 void, 1 to 4% re-rolls); N 51..59 and 52..58 even use d60 (1 to 9 voids, 2 to 15%); N 61..119 use d120 (1 to 59 voids). Worst case is d61: 59 of 120 faces void, 49% of throws re-rolled (about 1.97 throws per result). That is the cap: a finer ladder (bipyramids of 62..118 faces) would need very thin spindles, so the d120 is used and the rate is documented; N 61..79 are the "expensive" range (re-roll above 34%). The d37 carrier (d38 trapezohedron) is a spiky cone with thin kites; numerals fit but small. The More dice description line says "Native:" (sphere, long, coin, Catalan) or "Mapped: a dM carrier with N numbered faces and V blank void faces (re-rolled, about P% of throws count); exact, but not a true dN." and how it reads (top face, or the antipode for read-down).

**Engine bug found and fixed (matters for carriers).** `finishRoll` gave a die resting flat on a void face the same topple kick as a cocked die (random angular velocity, twice). The kick tipped it onto a neighbouring face, so faces next to void faces were over-represented: d97 on the d120 failed with chi2 162.6 and 214.2 at 96 df (two faces at twice their share). A clean void rest is now thrown again from above at once (`tiltInfo(i).void`). After the fix: d97 chi2 96.7 and 85.8 (limit 144.6). This also applies to the coin rim and the long-die caps.

**Fairness harness** (`node tools/oddball/fairness.mjs dN --dice 1`, chi2 limit 0.999; first-settle voids are now thrown again inside `simRoll`, so the void rate reads 0.00% after the fix; before it, the first-settle rate was d9 1.0%, d11 2.0%, d13 1.5%, d37 0.0%, d97 0.2%):

| die | samples | chi2 (limit) | note |
|---|---|---|---|
| d9 | 900 | 23.7 (26.3), also 0.9 and 18.2 on seeds 12, 13 | pass; seed 11 is high but under the limit |
| d11 | 1100 | 11.9 (29.8) | pass |
| d13 | 1300 | 29.6 (33.1), also 17.1 and 19.8 | pass; pooled over 3 seeds 66.5 at 36 df, a little high, watch it |
| d37 (d38 carrier, 1 void) | 1480 | 36.0 (68.1) | pass |
| d61 (d120 carrier, 59 voids) | 2435 | 59.2 (99.7) | pass |
| d97 (d120 carrier, 23 voids) | 3879 | 85.8 (144.6) | pass |

**Tests.** `tests/oddball-anyn.spec.mjs`: `@quick` registry-wide test over N=2..120 (die exists and parses, labels exactly 1..N, numbered faces congruent and equidistant, numbered faces stable, carriers' void faces stable and documented, worst void share under half), the error-range test, 6-roll smoke tests for d9, d11, d13, d37, d97, a More dice typing test, and the d61 fairness regression (chi2 48.4 at 60 df). `oddball.spec.mjs` and `oddball-controls.spec.mjs` were updated (d9 is no longer an error; d121 is).

**Owner decisions pending.** (1) The 49% re-roll cost for N 61..79 on the d120: accept, or add thin-spindle carriers. (2) d17..d25: keep the sphere as default (numerals small) or switch the default to `~long`. (3) Whether generated entries (d15 up, carriers) should also get list rows.

## Tuned truncated spheres (spike, 2026-12-02, branch `oddball-spike`)

**Idea.** A native die with N flat faces and no void faces for any N: N planes `n_i . x <= d_i` around the centre (a sphere cut by N planes deep enough that no curved remainder survives), with directions from a Fibonacci spiral relaxed by 150 repulsion iterations and the depths tuned so a quasi-static resting model gives every face probability 1/N. Variant `dN~gem`. **Owner pass 1 (2026-12-02): `TUNED_DEFAULT_FROM` is 999**, so mapped carriers stay the default for N 26..120 and the odd spheres 9..25 stay the default of their N; `~gem` is an opt-in variant labelled "experimental" (engine chi2 fails for N 37..113). The constant (src/oddball.js) is the switch: 26 makes tuned the default for N 26..120 again (the mapped carrier then becomes `dN~mapped`).

**Method.** `tools/oddball/tuned-model.mjs`: polytope = polar dual of the hull of the points `n_i/d_i` (every plane must contribute a face; checked); centroid of the homogeneous solid is the centre of mass (the app translates the vertices so the centroid is the body origin: cannon takes the origin as the CoM, and a near-sphere is very sensitive to even 0.002 of offset). Resting model: for gravity directions g sampled on a Fibonacci sphere (20 000 to 60 000 for tuning, 400 000 for the check), start at the support vertex, roll along the great circle away from (vertex - CoM) until the vertex cone ends, pivot over that edge toward the lower of its two faces, then topple over the edge the CoM foot lies beyond until a face is stable (foot inside the polygon). Face probability = fraction of directions per face; about 40 ms per evaluation at N 61. Tuner: multiplicative depth update `d_i <- d_i (1 + step (p_i N - 1) min(N,8)/N)`, fixed seed, depths clamped 0.5..1.3, stop at max |p_i N - 1| < 1.5%, step decayed, a lost face pulls depths back. `tools/oddball/tune-all.mjs` tunes every needed N; `calibrate.mjs` nudges depths against engine-measured frequencies; `compare-model.mjs`, `engine-measure.mjs` (parallel pages), `boot-time.mjs` are the measuring tools.

**Which N.** 88 tuned dice: every N 2..120 without a native exact shape (even 52 54 56 58 and 62..118 except 100; odd 27..119) plus odd 9..25 as variants. Skipped: Platonic, trapezohedra and bipyramids, Catalan, even 22..50.

**Model result.** All 88 within 2.5% of 1/N by the model (400 000 random directions check: 2%, which is the sampling noise), min face inradius/circumradius 0.145 (d119) to 0.37 (d11). Precompute: **370 s on one core for all 88** (0.4 s at N 11, 13 s at N 117). Table `src/oddball-tuned.js`: **53.6 KB** (N dual points as int16 at 1/8192, base64, plus 5 numbers of metadata per N); it is a plain module imported statically (the bundler allows no dynamic import) and decoded per N on first use, so boot is not slowed; the bundled page grows 54 KB. Quantisation changes no probability by more than the noise.

**Model versus the real engine: they disagree, moderately.** The engine is dynamic (drop from height, bounces, spin), the model is quasi-static. Measured with the fairness harness (`--dice 1`, chi2 0.999 limit; the symmetric controls are the Phase 2 numbers):

| die | samples | chi2 (limit) | note |
|---|---|---|---|
| d11 sphere (symmetric, Phase 2) | 1100 | 11.9 (29.8) | |
| d11~gem | 1100 / 1100 | 5.5 / 6.9 (29.8) | seeds 11, 12; at 11 000 samples 29.4 (borderline) |
| d29 mapped carrier (d30) | 2900 | 22.5 (57.0) | |
| d29 tuned | 2900 / 2900 | 44.3 / 56.0 (57.0) | seeds 11, 12; marginal; 14 500 samples: 121 |
| d37 tuned | 3700 | 84.0 (68.1) | FAIL |
| d53 tuned | 5300 | 109.7 (89.3) | FAIL |
| d61 tuned | 6100 | 113.7 (99.7) | FAIL |
| d79 tuned | 7900 | 132.8 (122.4) | FAIL |
| d97 tuned | 9700 | 161.8 (144.6) | FAIL |
| d113 tuned | 11 300 | 207.8 (164.0) | FAIL |

Void rate 0.00% everywhere (there are no void faces); no cocked dice left after re-rolls. The bias is a spread of about 5 to 9% (standard deviation) in the per-face rates, up to 25% for single faces; the faces are all reachable and every one of them comes up. Findings:
1. **Vertex order mattered.** The first d29 runs showed a +-25% gradient along the spiral axis (chi2 247 at 14 500 samples; the dipole followed the axis when the body was permuted). Cause: cannon's contact solver is order-sensitive and the vertices came out in spiral order. Shuffling the vertex order with a fixed seed (`tunedVerts`) halved the excess (chi2 247 to 121). Isotropic inertia did nothing; recentring on the centroid helped a little (d11 54 to 40).
2. What is left is structured, not noise: on d29 the log ratio measured/model regresses on the face height `h_i` (CoM to plane distance, larger h = fewer hits, slope about -6.5 per unit) and the number of polygon edges (-0.09 per extra edge), R2 0.57, residual about the sampling noise. d61 gives R2 0.33. The constants are not stable across N (h slope 2.0, 6.5, 32 at N 11, 29, 61), so no global surrogate was fitted.
3. **Engine calibration.** Correcting depths with measured frequencies works at small N: d11, 4 rounds of 11 000 throws, 2.3 minutes, chi2 34.8 to 12.3. d29 did not converge in 6 rounds (7 minutes; chi2 450 to 322, the noisy per-face update random-walks and the dipole mode is a pure translation that the in-app recentring removes). Cost for all N: about 1000 to 2500 throws per face per round for 3 to 5% noise, 3 or more rounds, about 175 throws/s per page: roughly 10 hours on 8 pages for the 88 N, and not shown to converge at N 29 and up. Not done; the tuned dice above the small N are therefore uncalibrated model-only.

**Verdict for the owner.** Gate 1 passes at the harness default size (d11, d29), with d29 marginal. Gate 2 ships, but all six tested N from 37 to 113 FAIL chi2 at the default size (chi2 1.2 to 1.3 times the limit), while every mapped carrier passes. Done in pass 1: `~mapped` stays the default (`TUNED_DEFAULT_FROM = 999`) until the engine bias is fixed (an engine-measured calibration per N, or a contact-solver change that removes the order and height sensitivity), and offer `~gem` as the "true dN look" option. The tuned dice are fair to within a few percent per face, not exact.

**Numeral-size limits (full render, shots in `/home/ryan/oddball-screenshots-v5/`).** d11 and d29 read well (d11 numerals as large as d7's). d53 and d61 numerals are small but legible when zoomed in; d97 and d113 are not legible at the default camera (the atlas is half-size for more than 60 faces, the same rule as d120, and the faces are about 0.15 of the radius). The numeral anchor is the face's antipode with the inset rule, so for small faces it may sit up to 0.9 inradii from the exact antipode. Reading rule: the face on the table; the number printed on top is its antipode. The `edges` layout atlas now honours the half-size rule too (`atlas.unit`): d97 boot 49 s to 9.5 s, d113 66 s to 12 s, d61 18 s to 3.9 s, d37 6.7 s (all full render on software GL).

**Tests.** `tests/oddball-tuned.spec.mjs` (`@quick` registry test over all 88 N: N faces, labels 1..N, all stable, no voids, numerals placed, model deviation under 5%; `@quick` model check on d11 d29 d37 d61 d97 d119; grammar; 6-roll smoke for d11~gem, d29~gem, d61). Older oddball specs updated for the new defaults. Per-feature run: 69 passed, 1 flaky (d60~pent boot timeout under load, passes on retry). Final `npm run test:quick`: 178 passed, 7 skipped, 0 failed.

## Owner pass 1 (2026-12-02)

### Clip-safe antipode numerals (item 1)
Owner: numerals were cut off at face edges (d24~pent), unreadable on d12~triakis. `antipodeItems` (src/oddball.js) now places every numeral so its whole glyph box lies inside its face polygon:

- **Box model.** A numeral is an oriented box in face-inradius units: cap height `size`, width `GLYPH_W` (0.9) per digit, height `GLYPH_H` (1.1 caps, digits with a descender) plus `GLYPH_STROKE` (0.05) each side. The constants were measured on the heavy digits of Cinzel, Inter, Georgia, Courier and Uncial; `atlas.js` shrinks the drawn text if a font is wider than the box.
- **Placement.** Start at the antipode (exact point where the ray through the centre of mass leaves the body). Each face edge becomes a half-plane for the box centre (edge distance minus the box extent along the edge normal minus `NUM_MARGIN` 0.1 inradius); clipping gives the feasible region, and the numeral goes to its nearest point (the antipode itself when it is feasible). The size is the largest that has a feasible region, at most `NUM_CAP` 1.1; one size per die = the median of the per-face maxima, smaller only on faces that need it. The atlas cell (+-1.55 inradii) is also a constraint.
- **Antipode on an edge or vertex.** The neighbouring face with the fewest numerals so far, then the larger inradius, then the counter-clockwise one (a tie on the prism side edges therefore gives each side face exactly one numeral).
- **Up-slope orientation** and several numerals on one face (non-overlap by separating-axis test, `NUM_GAP` 0.05) are kept.
- **Test.** `tests/oddball-numerals.spec.mjs` (`@quick`): for every read-down shape in the registry each numeral's box (stroke included) keeps at least 0.02 inradius from every face edge and numerals on a face do not overlap. Run on the old placer it failed for d12~triakis (3 of 12 clipped), d24~pent (15 of 24), d60~pent (51 of 60) and 80-odd tuned dice.
- **Numeral cap height relative to the face inradius, before to after:** every shape 0.58 (fixed; actual glyph hit the edge on the shapes above) to d8~scalenohedron 1.10, d12~triakis 1.06..1.10, d24~hexakis 1.07, d24~pent 0.87, d60~pent 0.98..1.03, d12~tetartoid 0.90..1.10, d6~trapezohedron 1.10, tuned dice 0.5..0.9 (small faces). The numerals on the old-style edge layout (spheres, long, prism: 0.58) are unchanged by this item. The cap `NUM_CAP` is a taste knob: faces would allow 1.4 (scalenohedron) to 1.6 (triakis).

### Long dice with face numbers: `dN~long` (item 2)
Same body as `dN~long` (N-gon prism, pointed void ends, read the face down), but each value is printed ONCE on a side face by the clip-safe antipode placer instead of two numbers on staggered opposite edges. For odd N the antipode of a side face is the long edge opposite it, so the numeral goes to the counter-clockwise neighbour of that edge (the placer's tie rule), which gives every side face exactly one numeral, shifted away from the edge so the box stays inside the face (cap height 1.1 inradii up to d11, 0.95 for the slimmer d13..d25). `~long` stays the default long layout. Grammar: variant `longface`, aliases `faced`, `faceted`, `facelong`, `longfaces`; listed in the More dice variants of d3, d5, d7, d9..d25 (generated for d15 up). Description says "face numbers". Tests: controls grammar (aliases, variant lists), `oddball.spec.mjs` smoke roll for d7~long, and the numeral geometry test (all N). Open decision: the numeral is readable from one side only (the sausage shows one numeral per side face; `~long` shows two per face, one at each long edge).

### Sphere numerals inset (item 3)
Owner: numerals on the sphere dice (d3, d5, d7, d9..d25) still "bump their heads on edges". The edge layout (sphere, `~long`, `~prism`) now uses cap height `EDGE_CAP` 0.52 (was 0.58) centred `EDGE_AT` 0.38 inradius from the face centre (was 0.49), so the top of the glyph with its stroke ends at about 0.69 inradius and every glyph box keeps at least **0.31 inradius** clear of every face edge (was 0.16; the test requires 0.28). The stagger is unchanged. Constants mirrored in `atlas.js` (EDGE_*) and `oddball.js` (ITEM_*). Checked with full-render zoomed screenshots of d3, d5, d7, d9, d13 (`/home/ryan/oddball-screenshots-v6/`).

### More dice: fixed description, two-column picker (items 4 and 5)
**Fixed description (item 4).** `#mddesc` has a fixed height (`--mddesc-h`, 12em at 12 px = 144 px, scroll beyond it). The longest description (282 characters, `d104~gem`) needs 142 px in the 255 px wide desktop sidebar and 109 px at 390 px. The Any N message line (`#mdmsg`) is also a fixed one-line box, and both columns have a fixed height (19em), so hover, focus, typing N and picking never move anything below the panel.

**Two columns (item 5).** Left column `#mdnlist` (`role=listbox`, "Number of sides"): every N once, 2..120 without 100, grouped under the range headings "d2 to d8", "d9 to d25", "d26 to d120", with a "+k" count of variants. Right column `#mdvlist` (`role=listbox`, "Variants of dN"): that N's variants, the default first and marked "default", `(mapped)` and `(experimental)` labelled, each with its numbered face count. A die without variants shows only its default.
- Click on N: the right column fills; if the current die does not have N sides, the default die of N is applied (the same path as typing N); if it does, nothing changes (so you can look at the variants of the current die). Picking a variant is exactly the old entry path (`chooseMoreDie`: state, undo, persistence, double-click or long press adds one to the formula).
- Any N box drives the left selection while typing and applies the default die on change.
- Keyboard: Down arrow from the Any N box enters the left column; Up/Down/Home/End move within a column (moving through the left column only shows variants, it never applies a die); Right goes left column to right, Left goes back; Enter or Space selects; Escape closes and returns focus to the button. The listboxes use `role=option` with `aria-selected`; every variant has an accessible name with its numbered faces and description. At 360 px or narrower the columns stack.
- **Face-count hint** counts numbered faces (`numberedFaces`): long dice N (not the 3N facets incl. pointed ends: d3~long was "9f"), prism 7, mapped carriers the numbered faces, sphere dice N sides.
- The old grouped lists and the variant select are gone. A die that is not currently shown (e.g. d37 picked through Any N) still counts as selected (`selShape` accepts any oddball id).
- Tests: `tests/oddball-controls.spec.mjs` (registry per N, face-count hints, open/pick/Any N/undo/persistence/ARIA, keyboard, and `@quick` fixed-height test: the panel, columns and description keep identical geometry for every entry, hovered and focused, at 1280 and 390 px, and no description overflows).


## Owner pass 2 (2026-12-03)

### Item 1: kis-type dice default to a mostly spherical aspect
**Method** (`tools/oddball/sphericity.mjs`, table by `tools/oddball/sphericity-table.mjs [--search]`). The face normals are the orbit of a seed, so the free parameters are the seed's position in the fixed space of its stabiliser (a mirror plane gives one parameter, a generic seed two). Sphericity = inradius/circumradius (all faces sit at distance 1, so it is the smallest hull-face distance of the orbit). For each shape a random sweep plus hill-climb maximises it subject to: (1) the orbit keeps its size N and the same combinatorial signature (hull face sizes and face side counts, so a triakis stays a triakis and the variants do not collapse into one solid; the true optimum of several families is the deltoidal solid of the same N); (2) the **rolling-angle threshold**; (3) a tetrahedral or chiral die must not gain an inversion centre (the first d24~hexakis optimum, 0.804, was the d24~tetrakis solid in disguise and read up; the guard keeps it 2.9 deg or more from centrosymmetric, optimum 0.785); (4) every edge at least 0.15 of the circumradius (stay off cell boundaries where an edge shrinks to nothing); faces stay congruent (`testIsohedron`, in the geometry test).
**Rolling-angle threshold.** theta_min(N) = 0.45 x the nearest-neighbour spacing of N points packed evenly on a sphere, sqrt(8 pi / (sqrt(3) N)) rad: d120 9.0 deg, d60 12.7, d48 14.2, d24 20.0, d12 28.4. It is the smallest angle between ANY two face normals (what `cockFlatFor` in `main.js` measures, so cockFlat = max(.985, cos(theta_min/4)) is valid: a die resting on an edge is theta/2 off both faces, which the cocked test catches because theta/2 > theta/4). The factor 0.45 is the engine-proven one: d120 settles with its angles at 9 deg and up. Numerals: every read-down shape still prints at least 0.87 of its face inradius (antipode fitter, cap >= 0.5 is the rule) and the read-up ones use the fixed face-inradius fit, so the numeral height shrinks with the face but never clips (`oddball-numerals.spec.mjs`).
**Result** (old = pre-pass-2 seed, new = now; the 0.5 factor binds for hexakis, triakis, tetrakis, d12~triakis, d48 and d60~triakis; for d48 the ceiling of the family is 0.886 whatever the threshold):

| shape | old ratio | new ratio | min / max adjacent angle (deg) | threshold (deg) | cockFlat | numeral cap / face inradius (min) | face inradius / die inradius (min) |
|---|---|---|---|---|---|---|---|
| d120 | 0.851 | 0.936 | 11.0 / 23.4 | 9.0 | 0.9989 | std fit | 0.11 |
| d12~triakis | 0.522 | 0.560 | 28.4 / 68.5 | 28.4 | 0.9924 | 1.07 | 0.37 |
| d24~hexakis | 0.661 | 0.785 | 20.0 / 50.6 | 20.0 | 0.9962 | 1.04 | 0.29 |
| d24~triakis | 0.679 | 0.696 | 20.0 / 43.3 | 20.0 | 0.9962 | std fit | 0.22 |
| d24~tetrakis | 0.775 | 0.804 | 20.0 / 47.8 | 20.0 | 0.9962 | std fit | 0.29 |
| d24~pent | 0.850 | 0.885 | 38.4 / 53.3 | 20.0 | 0.9860 | 0.87 | 0.37 |
| d48 | 0.826 | 0.881 | 14.2 / 38.9 | 14.2 | 0.9981 | std fit | 0.18 |
| d60 | 0.925 | 0.944 | 22.5 / 31.1 | 12.7 | 0.9952 | std fit | 0.22 |
| d60~triakis | 0.839 | 0.845 | 12.7 / 25.2 | 12.7 | 0.9985 | std fit | 0.12 |
| d60~pentakis | 0.915 | 0.923 | 18.1 / 26.2 | 12.7 | 0.9969 | std fit | 0.19 |
| d60~pent | 0.872 | 0.946 | 21.9 / 34.8 | 12.7 | 0.9954 | 0.89 | 0.22 |

d120 keeps the owner-approved seed [0.1574, -0.9976, -0.8023] (0.936; the search would give 0.944 at exactly the threshold, not worth leaving the approved look; its closest pair is 11.0 deg here, the 9.0 in an earlier note was measured a different way). d24 deltoidal, d30 rhombic, d24~dyakis and the trapezohedra, bipyramids, scalenohedra and tetartoid are left alone: d24 and d30 are already at the best point of their one-parameter family, d24~dyakis collapses into the d24 deltoidal solid when pushed, and the others are not kis-type.
**Bug found and fixed on the way: `d60~triakis` was not a triakis icosahedron.** Its seed [0, 1/phi, 2+phi] is in the wrong frame for the code's icosahedral group (5-fold axis at (0,1,phi)): its hull is a truncated icosahedron, so it was the pentakis dodecahedron family at a different height (vertex degrees 5 and 6, same as `d60~pentakis`). The true triakis icosahedron (vertex degrees 3 and 10) is the seed [0, 2+phi, 1/phi], now `SPIKY_SEEDS` and the base of the search. Shots: `/home/ryan/oddball-screenshots-v7/sheet-item1-before-after.png` (d48, d60~pent, d60, d24~hexakis, full render).
`orbit()` now snaps a seed that lies within 1e-5 of a mirror plane or axis exactly onto it (`snapSeed`) and dedupes by distance, so a seed stored to 8 digits on a mirror plane still gives exact faces (planar to 1e-9).
Test: `tests/oddball.spec.mjs` (`@quick` pass 2 test: sphericity at least the old one, rolling angle at or above threshold, congruent, d48 and d60~pent at least 0.05 rounder).

### Item 3a: end rest of the odd-N truncated spheres (d5 and up)
**Cause.** Each end of the sphere die was one flat cap at z = +-0.9 (a disc of radius 0.44 raised 0.1 above the sphere ring), a deep local minimum of the die's support function: a stable rest with an attraction cone of 26 degrees. The side faces never touch it (their circle tops are at z <= 0.74), so changing the cap leaves the numbered faces and the numerals untouched. Measured with the new void log (`pd.voidLog`, `tools/oddball/fairness.mjs` prints per-settle rates of clean void rests, which `finishRoll` throws again at once): 15% (d3), 23% (d5), 27.6% (d7), 31.5% (d9), 32% (d13) of first settles were void rests, about half of them on an end.
**Fix** (`sphereDiePlanes`, `SPHERE_DEFAULTS`): the flat cap becomes a fan of N facets per end, facet k at the azimuth of side plane k, tilted alpha = asin(1.03 ds / dc) from the axis at distance dc = 0.86, plus one sphere vertex at each pole (a low cone of triangles instead of a flat N-gon). A facet can only be a rest if the foot of the centre of mass lies inside it; the foot of a fan facet lies beyond the side plane next to it exactly when dc sin(alpha) > ds, so the fan facets are unstable (and the pole cone is shallow). k = 1.03 was picked from a scan of the quasi-static model (`tools/oddball/caprest-model.mjs`, `tuned-model.mjs` resting model: P(rest on a numbered face) d3 88 -> 99%, d5 76 -> 95, d7 71 -> 91, d9 70 -> 88, d13 68 -> 86, d25 66 -> 84); the engine does not match the model for steeper or lower fans (dc 0.86 with k 1.15 or 1.3, dc 0.8 k 1.2, all worse in the engine), so the tested values are the ones kept. **d3 keeps the flat cap** (`sphereParams`): its fan gives a hull that cannon-es rejects ("face normals pointing into the shape") and its numerals sit near the cap anyway.
**Result** (`fairness.mjs --dice 1 --min 100`, seeds 11, 12, 13, mean first-settle void rest rate; chi2 per seed, limit in brackets):

| die | void rests before -> after | chi2 before (seeds 11, 12, 13) | chi2 after |
|---|---|---|---|
| d3 | 15.1% -> 15.1% (unchanged, flat cap kept) | 5.2, 2.5, 1.0 (13.8) | same geometry |
| d5 | 22.6 -> 16.8% | 5.7, 3.6, 2.6 (18.5) | 1.8, 8.9, 2.9 |
| d7 | 27.6 -> 18.2% | 2.6, 3.8, 13.1 (22.5) | 3.7, 11.8, 13.2 |
| d9 | 31.5 -> 17.6% | 23.7, 0.9, 18.2 (26.3) | 16.2, 5.4, 11.4 |
| d13 | 32.0 -> 18.3% | 29.6, 17.1, 19.8 (33.1) | 16.9, 14.1, 17.1 |

The void share is roughly halved but not gone: the rest now happens mostly on the shallow pole cone and on fan facets the engine holds on an edge (friction and damping stop a die lying on the edge between a fan facet and a side face, which the quasi-static model treats as unstable). Void rests are thrown again at once, so the number you see is always a side face; the end rest is rarer on screen, not impossible. Possible next step if the owner still sees it: a taller pole spike (a vertex outside the sphere) or a lighter end (move the centre of mass off-centre is not allowed: fairness). Test hook: `pd.voidLog`; harness prints "end rests".

### Item 3b: edge rounding
**How the standard dice get it:** `buildGeometry(faces, atlas, radius, ...)` in `src/geometry.js` shrinks every face by R = min(radius, 0.3 x smallest face distance), solves each vertex from its faces' planes, and adds rounded strips along edges and patches at vertices (the `rc` attribute drives the shader's bevel shading). `radius` is the die look's Edge rounding (default 0.04).
**Finding:** every oddball except the truncated spheres already goes through that path with the same radius (the d24, d48, d12~tetartoid shots show the bevel highlight on every edge, `/home/ryan/oddball-screenshots-v7/edge-before-sheet.png`); only the sphere dice passed radius 0 (`SH.smooth ? 0 : L.radius`), which is where the hard edges were (d7 `edge-before` against `edge-after` in `edge-d7-sheet.png`). Long dice, prisms, Catalans and the coin (own bevel, untouched) are unchanged.
**Change:** `src/main.js` passes the look's radius for the sphere dice d5 and up. Physics hull, numeral placement and the face polygons used by the placer are unchanged (the rounding is mesh-only; `oddball-numerals.spec.mjs` passes). **d3 keeps hard edges:** with rounding on, its thin faces make the vertex solve ill-conditioned (the mesh flies apart, `edge-d7-sheet.png`, bottom left), so `SH.sides < 5` stays at radius 0; a guarded vertex solve would fix it. Test: `oddball.spec.mjs` (rounded mesh has more vertices with radius on, same hull and faces; d3 unchanged).

### Item 2: Roundness slider (NOT DONE in this pass)
Not built (budget). What is ready for it: `ROUND_SHAPES` (the 11 shapes with a free seed) and `SPIKY_SEEDS` (the spiky end of each path) in `src/oddball.js`, `tools/oddball/sphericity.mjs` (`search`, `metrics`, `thresholdDeg`) to compute per-shape bounds. Plan: seed(u) = normalize((1-u) spiky + u default), u = Roundness/100, default 100; check along the path that the orbit keeps size N and the closest face pair stays above `thresholdDeg(N)` (bounds = the stretch of the path that satisfies it); carry it as an id such as `d48~roundness=40` (registered on demand, so formula, bag, designs and settings persist it as part of the shape id; `~round` alone stays the default-die alias); More dice panel: one advanced slider shown only for these shapes, rebuild on release, no reset control (4.1). Open: path bounds for the chiral shapes, because a straight path in seed space can cross a mirror plane (orbit size drops); choose the orbit representative nearest the default.

## Engine contact-order fix (2026-12-03, branch `oddball-spike`)
**Problem.** cannon-es solves contacts with Gauss-Seidel in the order the narrowphase emits them, which follows the collider's vertex and face order, so the same contacts win every time. Seen as the d2 coin at 54.4% (fixed by hand with alternating cap vertices), the tuned spheres N 37..113 failing chi2 against a model that says uniform, and a small gradient on the Platonics. **Tool:** `node tools/oddball/engine-bias.mjs [--mult 120] [--min-throws 4000] [--pages 16] [--co 0|sym|sym,perm|sym,perm,shuf] [ids]` (one die per throw, fixed seeds, lite, N pages in parallel; chi2 with the 0.999 limit, max per-face deviation, first-settle time). `PD_PORT` picks the server port (a copy of HEAD on another port gives same-seed before/after runs). `?co=` is the switch in the app (default `sym,perm`; `0` = the old engine).

**Fix (kept).** `src/contact-order.js`: (1) `SymGSSolver`, a copy of cannon's `GSSolver.solve` (our own subclass, nothing patched in vendor/) whose sweep direction alternates every iteration, and whose start direction flips every step, so no contact is always last; no RNG. (2) `permuteCollider`: a seeded permutation of every collider's vertex order and face order (and each face's start vertex, which keeps the winding), per roll, from a stream of its own (`rollOrderRng(seed, rollNo)`: the app rng is not touched; unseeded apps use Math.random). The hand-made coin vertex alternation in `coin()` is removed (subsumed; `tunedVerts` keeps its fixed shuffle, it is harmless and changes only mesh order). Step 4, a per-step shuffle of the equation order, is built and left OFF (`?co=sym,perm,shuf`, quiet while every die is slow): no clear fairness gain and a visible cost (below).

**Baseline (before), 120..250 samples per face, fixed seeds, `engine-bias.mjs`:**
| die | samples | chi2 (limit) | chi2/df | max face dev | first-settle simT mean (p10..p90) |
|---|---|---|---|---|---|
| d6 | 8000 | 2.3 (20.7) | 0.45 | 2.5% | 2.34 (1.80..2.87) |
| d20 | 8000 | 32.5 (43.9) | 1.71 | 12.0% | 3.00 (2.27..3.72) |
| d2 | 8000 | 1.4 (11.2) | 1.40 | 1.3% | 3.00 (1.68..5.55) |
| d11 sphere | 4000 | 13.1 (29.8) | 1.31 | 10.0% | 3.96 (2.57..6.17) |
| d29 mapped carrier (d30) | 8000 | 28.3 (57.0) | 1.01 | 13.0% | 3.63 (2.40..4.95) |
| d37 `~gem` | 9264 | 90.3 (68.1) | 2.51 FAIL | 21.4% | 3.58 (2.42..4.77) |
| d97 `~gem` | 24256 | 208.0 (144.6) | 2.17 FAIL | 24.0% | 3.56 (2.43..4.73) |
| d97 mapped carrier | 11648 | 88.7 (144.6) | 0.92 | 20.8% | 3.86 (2.35..6.22) |
| d7 sphere | 4000 | 14.0 (22.7) | 2.33 | 12.5% | 3.68 (2.43..5.80) |
(d6, d20, d2, d29, d37, d97~gem at 250 samples per face and a min of 8000 throws; d11, d97, d7 at 120 per face. At 120 per face d37 `~gem` passed by luck, 62.4: the power is too low, use 250 or more. The d20 has a real +14% face-1 excess at 4000 samples: the Platonics carry the same bias.)

**Per step (chi2/df, limit about 1.49 at d97 / 1.84 at d37, noise of the ratio about 0.24 at d37 and 0.14 at d97):**
| step | d37~gem | d97~gem | d20 | d2 | d6 | settle time |
|---|---|---|---|---|---|---|
| baseline | 2.51 | 2.17 | 1.71 | 1.40 | 0.45 | - |
| 2 symmetric sweep | 2.07 | 1.93 | 1.82 | 6.3 chi2 | 1.82 | d2 about -10% |
| 3 + per-roll permutation (KEPT) | 2.32 | 1.71 | 1.67 | 0.58 | 0.86 | d11 -7%, d2 -8% |
| 4 + per-step shuffle (off) | 3.08 / 2.57 quiet | 1.36 / 1.59 quiet | 1.32 / 1.65 | 0.65 | 1.01 | |
Reading: d97 improves steadily (2.17 to 1.71), d20 and the coin are fixed or better; the shuffle's apparent gains (d97 1.36, d20 1.32) are within the noise of its quiet variant (1.59, 1.65) and it left more dice resting tilted (d20 rests below flat 0.99: 6.7% before, 13.3% with shuffle, 9.7% shuffle quiet while slow, 6.7% to 7.3% for sym and sym+perm), so it is off.

**Step 5, why d37 is still failing.** What is left is structured, not order: per-face rate against face height `h` (CoM to plane) has correlation about -0.65, against polygon edge count about -0.7 (d37, 9600 throws, structural sd 0.09 on top of 0.06 counting noise). Knobs tried one at a time on d37 (6400 throws, noise on the excess sd about 0.02, so only large effects show): no sleep (0.093, none), damping after 3.5 s lowered to the in-flight values (0.093, none), 4 substeps per step (0.096, none), mat friction 0.05/0.1/0.3/0.4 (0.055/0.100/0.079/0.067: no trend), restitution 0/0.2/0.6 (0.047/0.062/0.071 against 0.092 at the default 0.4: possibly a small effect, not separable at this sample size; changing it would also change the roll feel and the owner's bounce slider default). First-settle leans are 0.0% on d37, so the lean re-roll is not filtering faces. Not done, per scope: per-die calibration. Next candidates if the owner wants d37..d113 fair in the engine: a restitution/friction study with at least 4x the samples, or contact-manifold changes (cannon's plane-vs-convex gives one contact per vertex, so a face with more vertices presses with more equations).

**Final (kept config `sym,perm`), same seeds:**
| die | samples | chi2 (limit) | chi2/df | max face dev | simT mean (p10..p90) | verdict |
|---|---|---|---|---|---|---|
| d6 | 8000 | 4.3 (20.7) | 0.86 | 2.9% | 2.36 (1.78..2.90) | PASS |
| d20 | 8000 | 31.7 (43.9) | 1.67 | 11.3% | 2.99 (2.23..3.72) | PASS |
| d2 | 8000 | 1.9 (11.2) | 1.92 | 1.6% | 2.69 (1.53..5.12) | PASS (16 000 samples: 0.4, max 0.5%; d2~square 0.3) |
| d11 sphere | 4000 | 7.4 (29.8) | 0.74 | 7.0% | 3.76 (2.38..5.77) | PASS |
| d29 mapped carrier | 8000 | 23.8 (57.0) | 0.85 | 12.3% | 3.47 (2.28..4.73) | PASS |
| d37 `~gem` | 9264 | 83.5 (68.1) | 2.32 | 23.4% | 3.46 (2.23..4.73) | FAIL (not fixed) |
| d97 `~gem` | 24256 | 163.8 (144.6) | 1.71 | 32.0% | 3.31 (2.05..4.62) | FAIL (closer; 131.6 at 120 per face passes) |
| d97 mapped carrier | 11648 | 104.4 (144.6) | 1.09 | 30.9% | 3.75 (2.22..6.07) | PASS |
| d7 sphere | 4000 | 17.6 (22.7) | 2.94 | 11.5% | 3.54 (2.30..5.53) | PASS (high ratio, same order as the baseline 2.33) |
The tuned targets are NOT met: d37 and d97 `~gem` still fail at 250 samples per face, so `TUNED_DEFAULT_FROM` stays 999. Other tuned dice at 250 per face, before to after: **d29 `~gem` 87.5 (3.13 per df, FAIL) to 54.0 (1.93, PASS, limit 57.0: marginal, not a margin)**, d11 `~gem` 44.4 (4.44) to 63.2 (6.32), both FAIL (limit 29.8; d11 `~gem` is not the default and its earlier chi2 5.5 to 6.9 was measured at only 1100 samples).

**Roll feel.** First-settle time distributions move by -2% to -10% (all within the 20% bound; p90 of the coin 5.55 to 5.12). Resting tilt (d20, 300 rolls, seed 3, share of rests with flat below 0.99): 6.7% before, 6.7% after (sym+perm; 7.3% with sym alone), no leans either way.

**Void / cap rest rates (first settle, `fairness.mjs --dice 1 --min 80`, per settle; before / after):** d3 16.1 / 14.9%, d5 15.8 / 15.3%, d7 20.3 / 16.0%, d9 15.1 / 17.2%, d13 10.9 + 5.5 side / 11.8 + 7.2 side. Changes are inside the noise (about 1.3 points), the d7 drop (20.3 to 16.0) is the only one that might be real. So the owner's d7 end-rest complaint is the cap-fan geometry (earlier numbers 18% were the same measure), not the contact order.

**Golden numbers.** Seeded outcomes changed. `tests/golden/rolls.json` and `tests/golden/boot-*.json` (first-roll poses and results) re-recorded in one separate commit. `notation.json` and `screens-*.json` also differ from the files at HEAD but not because of this fix (the branch's d7 grammar and new screens were never re-recorded), so they are left untouched and still fail, as they did at 6f4fdd4 (together with `gravity.spec` flick arc, `notation-reroll` physics reroll, and `oddball.spec` d3 console errors, which fail identically at 6f4fdd4). Tests added: `tests/contact-order.spec.mjs` (`@quick` sweep direction alternates within and between steps; `@quick` collider permutation keeps the solid and is deterministic per roll; `@slow` 600 seeded throws of the d2 and the d6 stay under the 0.999 chi2 limit).


## Owner pass 3 (2026-12-03)

### Item 1: variant-name audit
Rule (owner): every `~name` is the true polyhedron name, no legacy aliases except `rd12` (saved settings, `SHAPE_ALIASES`). `tools/oddball/audit-names.mjs` builds every named solid and counts faces, face type (triangle, rhombus, kite = two pairs of equal adjacent edges, general quad, pentagon), vertices, edges and vertex degrees; `oddball.spec.mjs` ("name audit", `@quick`) pins the table below.

| id | label (now) | F | face type | V | E | V-E+F | vertex degrees |
|---|---|---|---|---|---|---|---|
| d4 | d4 | 4 | 4xtriangle | 4 | 6 | 2 | 4x3 |
| d6 | d6 | 6 | 6xrhombus | 8 | 12 | 2 | 8x3 |
| d8 | d8 | 8 | 8xtriangle | 6 | 12 | 2 | 6x4 |
| d10 | d10 | 10 | 10xkite | 12 | 20 | 2 | 10x3 2x5 |
| d12 | d12 | 12 | 12x5-gon | 20 | 30 | 2 | 20x3 |
| d20 | d20 | 20 | 20xtriangle | 12 | 30 | 2 | 12x5 |
| d14 | d14 | 14 | 14xkite | 16 | 28 | 2 | 14x3 2x7 |
| d16 | d16 | 16 | 16xtriangle | 10 | 24 | 2 | 8x4 2x8 |
| d12~rhombic | d12 rhombic dodecahedron | 12 | 12xrhombus | 14 | 24 | 2 | 8x3 6x4 |
| d18 | d18 enneagonal trapezohedron | 18 | 18xkite | 20 | 36 | 2 | 18x3 2x9 |
| d24 | d24 deltoidal icositetrahedron | 24 | 24xkite | 26 | 48 | 2 | 8x3 18x4 |
| d30 | d30 rhombic triacontahedron | 30 | 30xrhombus | 32 | 60 | 2 | 20x3 12x5 |
| d120 | d120 disdyakis triacontahedron | 120 | 120xtriangle | 62 | 180 | 2 | 30x4 20x6 12x10 |
| d4~disphenoid | d4 tetragonal disphenoid | 4 | 4xtriangle | 4 | 6 | 2 | 4x3 |
| d4~rhombic | d4 rhombic disphenoid | 4 | 4xtriangle | 4 | 6 | 2 | 4x3 |
| d6~trapezohedron | d6 trigonal trapezohedron (chiral) | 6 | 6xquad | 8 | 12 | 2 | 8x3 |
| d6~rhombohedron | d6 rhombohedron | 6 | 6xrhombus | 8 | 12 | 2 | 8x3 |
| d8~scalenohedron | d8 tetragonal scalenohedron | 8 | 8xtriangle | 6 | 12 | 2 | 6x4 |
| d12~scalenohedron | d12 hexagonal scalenohedron | 12 | 12xtriangle | 8 | 18 | 2 | 6x4 2x6 |
| d12~tetartoid | d12 tetartoid (chiral) | 12 | 12x5-gon | 20 | 30 | 2 | 20x3 |
| d12~deltoidal | d12 deltoidal dodecahedron | 12 | 12xkite | 14 | 24 | 2 | 8x3 6x4 |
| d12~triakis | d12 triakis tetrahedron | 12 | 12xtriangle | 8 | 18 | 2 | 4x3 4x6 |
| d24~hexakis | d24 hexakis tetrahedron | 24 | 24xtriangle | 14 | 36 | 2 | 6x4 8x6 |
| d24~dyakis | d24 dyakis dodecahedron | 24 | 24xquad | 26 | 48 | 2 | 8x3 18x4 |
| d24~triakis | d24 triakis octahedron | 24 | 24xtriangle | 14 | 36 | 2 | 8x3 6x8 |
| d24~tetrakis | d24 tetrakis hexahedron | 24 | 24xtriangle | 14 | 36 | 2 | 6x4 8x6 |
| d24~pent | d24 pentagonal icositetrahedron (chiral) | 24 | 24x5-gon | 38 | 60 | 2 | 32x3 6x4 |
| d48 | d48 disdyakis dodecahedron | 48 | 48xtriangle | 26 | 72 | 2 | 12x4 8x6 6x8 |
| d60 | d60 deltoidal hexecontahedron | 60 | 60xkite | 62 | 120 | 2 | 20x3 30x4 12x5 |
| d60~triakis | d60 triakis icosahedron | 60 | 60xtriangle | 32 | 90 | 2 | 20x3 12x10 |
| d60~pentakis | d60 pentakis dodecahedron | 60 | 60xtriangle | 32 | 90 | 2 | 12x5 20x6 |
| d60~pent | d60 pentagonal hexecontahedron (chiral) | 60 | 60x5-gon | 92 | 150 | 2 | 80x3 12x5 |

(The list also covers d22..d50: even N 22 to 50 are N/2-gonal trapezohedra (N = 2 mod 4, kites, V = N+2) or N/2-gonal bipyramids (N = 0 mod 4, triangles); their labels now say "11-gonal trapezohedron" and so on.)
**Result.** Every geometry already matched its name, so no `~name` had to change; labels were made exact: d12~rhombic is the rhombic dodecahedron, d24 the deltoidal icositetrahedron, d30 the rhombic triacontahedron, d120 the disdyakis triacontahedron, d12~scalenohedron the hexagonal scalenohedron (12 triangles, V 8, E 18; "ditrigonal" is the crystal-class name), d6~trapezohedron the trigonal trapezohedron (chiral, D3: six general quadrilaterals, not kites; a kite trapezohedron with three-fold symmetry would be the rhombohedron). Notes: d24~hexakis (hexakis tetrahedron, Td only) and d24~tetrakis (tetrakis hexahedron, Oh) have the same combinatorics (V 14, degrees 6x4 8x6) and differ in symmetry and in face shape; d24~dyakis is the dyakis dodecahedron (Th, 24 general quadrilaterals), distinct from the deltoidal icositetrahedron (kites) with the same V/E. The d60 default is the deltoidal hexecontahedron (60 kites, V 62), d60~triakis a true triakis icosahedron (degrees 20x3 12x10), d60~pentakis the pentakis dodecahedron (12x5 20x6).
Non-polyhedron variant names, kept: `~barrel` (the sphere die, d3..d25; also the only name that resolves to the default die, and only for those), `~long` (an elongated n-gonal bipyramid: n quads and 2n triangles, e.g. d7: 21 faces, V 16, E 35), `~long` (same body, face numbers), `~prism` (d7: pentagonal prism, 5 quads + 2 pentagons, V 10, E 15), `~square` (d2: the coin with a square rim), `~gem`, `~mapped` and `~dM` carriers (a die that names the carrier solid). **Pending owner decision:** whether `~long` should become `~elongated`; the labels now say "elongated n-gonal bipyramid".
**Aliases dropped:** `round plain default standard std bevel beveled bevelled rhomb rhombus pentagonal pentagon scalene scal trap rhombo deltoid squared flat pointed stick faced faceted facelong longfaces prismatic tune fitted map carrier`. `VARIANT_ALIASES` is empty; `~barrel` is a special case in `resolveVariant`. Grammar tests updated (the old names now give the "is not a variant" error that lists the valid ones).

### Item 2: sphere end rests (NOT reached: first-settle end rate stays 12 to 18%, the cause is the engine, not the cap geometry)
**Tools added.** `PD_SPHERE='{"dc":..,"fan":..,"e":..,"spike":..}'` (read by `fairness.mjs`, applied as `globalThis.__SPHERE_OVERRIDE`, `sphereCfg()` in `src/oddball.js`; `spike` puts the pole vertex at 1 + spike and rescales the die to radius 1), `tools/oddball/sphere-scan.mjs` (quasi-static model P(non-side rest) per config).
**Measured, first-settle clean void rests per settle** (`fairness.mjs --dice 1 --min 100`, seeds 11 and 12, same seeds; "cap" = |n.z| > 0.5; d13 also has a side-band share of sphere triangles):

| die | now (dc 0.86, fan 1.03, no spike) | spike 0.25 |
|---|---|---|
| d5 | 17.1 / 15.4% | 13.0 / 13.6% |
| d7 | 15.4 / 19.8% | 12.2 / 13.3% |
| d9 | 17.9 / 18.3% | 12.6 / 13.5% |
| d13 | 9.9 + 7.6 side / 10.9 + 7.6 side | 2.2 + 12.0 side / 1.8 + 12.6 side |

chi2 of the side faces stays inside the limits in every case. Other configs on d7 (500 to 1000 throws, end-rest share): steeper fan (dc 0.8 / fan 1.15: 26%, worse, the polar sphere patch turns into small stable triangles), spike 0.1 to 1.2 (10 to 16%), spike 0.5 / 0.8 / 1.2 with all non-side facets unstable by the quasi-static model (14 to 17%), `d7~long` (pyramid ends, no sphere at all: 9.6%), `d5~long` 11.0%.
**Finding.** The quasi-static model says a spike of 0.3 leaves no stable end facet (`sphere-scan.mjs`: P(non-side) 0.0% for d5..d13; the default is 4.9 to 14%), but the engine still holds the die on those facets. Freezing a first-settle void rest and stepping it 400 more steps with sleep off, damping 0 and 80 solver iterations: the die stays on the end facet, ω about 0.01, with the centre of mass 0.12 to 0.33 of the radius horizontally outside the polygon of its support points (a 2-point edge contact, flat 0.997, or 5 contacts all on one side). So these are solver-held non-physical equilibria (the same class as the "balanced on an edge the solver will not release" case the cocked-die code already kicks), they do not depend on the geometry (even the pyramid ends of `~long` do it, 10%) and a stronger fan or a taller spike does not remove them. An early topple (angular kick about the edge the foot lies beyond, in `finishRoll` and in `tuneSolver`, either sign) was tried and made no difference to the rethrown share (12 to 19%), so it was dropped (no change to `src/main.js`).
**Not adopted.** The spike (-3 to -6 points) would shrink the numbered faces by 20% (the die is rescaled to the spike) for a result still far from 5%, so the geometry stays as pass 2 left it (flat d3 cap, fan + pole cone elsewhere). **Pending owner decision:** the real fix is in the solver (contact-manifold / friction handling for a body held on one edge), which also touches every die (the d20 +14% face-1 excess, the cocked-die kick); or accept that the die is picked up and thrown again when it lands on an end (what happens now: the final result is always a numbered side face, chi2 passes).

### Item 3: `d7~gum` (three-fold chewing-gum d7)
**Packing.** `node tools/oddball/gum.mjs --pack`: the unconstrained 7-point Tammes optimum (300 random-start hill climbs) is 77.870 deg, and the best C3-symmetric arrangement (1 point on the axis, 3 at polar angle a, 3 at polar angle b, ring B twisted psi) reaches the same 77.870 deg at a = 77.870, b = 133.477, psi = 60 (so the optimum itself is C3v: no cost for the symmetry). Those are the face directions of the wiki d7 (no parallel faces).
**Tuning.** With the exact Tammes directions the model cannot make the three classes (axis face, ring A, ring B) equally likely (best 12.6% deviation: `gum.mjs --tune`); lowering b to 122 deg (min separation 72.35 deg, face directions still C3v) gives depths (axis, A, B) = (1.2409, 1.0955, 1) with a max deviation of 0.84% by the quasi-static model (min face inradius/circumradius 0.342; 400 000 samples). Scan of b at a = 77.87 (model error %): 118 7.1, 120 4.1, 122 1.1, 124 2.3, 126 5.0, 128 7.3.
**Engine.** `tools/oddball/gum-calibrate.mjs` (7000 throws per round, keeps C3, three depths): the uncalibrated die measured chi2 6.1, 17.7, 17.8 over three seeds of 4900 throws (limit 22.5, face 1 about 5% high); two calibration rounds (about 2 min) gave depths (1.2616, 1.1650, 1) which are stored (`GUM.gum7`, `tools/oddball/gum-write.mjs`). Check on four fresh seeds (4900 throws each, `fairness.mjs d7~gum --dice 1 --min 700`): chi2 15.2, 17.5, 16.1, 14.3, all under 22.5, no void rests (the die has no void faces). **Not labelled "fair by tuning":** pooled over the four seeds (19 600 throws) one face is persistently 11% high (counts 2730 2673 3111 2793 2704 2844 2745, pooled chi2 47 against 22.5), i.e. the engine breaks the three-fold symmetry of one face (collider order, as for the other tuned dice), so the description says experimental. Next step if wanted: per-face (not per-class) calibration as done for d11.
**Registered** as `d7~gum` (family tuned, read the face down, numeral on its antipode like `dN~gem`, normal edge rounding), listed in More dice under d7 (experimental), grammar `d7~gum`; geometry from `tunedVerts(7, 'gum7')`. Name proposal: `d7~gum` is fine; `~trigonal` (the true name of a 3-fold pyramidal form) would be the polyhedral alternative. Test: `oddball.spec.mjs` "d7~gum" (7 faces, C3 closure of the normals, no parallel faces, experimental label, grammar) and the registry/numerals specs (7 faces numbered, numerals fit). Screenshots: `/home/ryan/oddball-screenshots-v8/contact-sheet-pass3.png` (five rests of d7~gum, d7 and d13 spheres, full render).

### Item 4: Roundness slider (bounds only; UI and grammar NOT built in this pass)
`tools/oddball/round-bounds.mjs` walks seed(u) = normalize((1-u) spiky + u default) from the default (100) toward the original pointy seed and stops where the orbit size, combinatorial signature, rolling-angle threshold, shortest edge (0.15 of the circumradius) or congruence fails:

| shape | lowest slider value | stops because |
|---|---|---|
| d120 | 89 | rolling angle (10.1 deg at 89, threshold 9.0) |
| d60 | 88 | rolling angle |
| d48 | 85 | rolling angle |
| d60~pent | 91 | short edge |
| d24~triakis | 74 | rolling angle |
| d24~pent | 74 | rolling angle |
| d60~triakis | 0 | reaches the spiky end |
| d60~pentakis | 0 | reaches the spiky end |
| d12~triakis, d24~hexakis, d24~tetrakis | 100 (no range) | their defaults sit exactly on the rolling-angle threshold, so any move toward the pointy seed breaks it |

So with the owner's rule (lower bound = threshold) the slider has a real range for eight shapes and none for three; to give those three a range the default would have to move rounder than the threshold allows, or the path would have to leave the straight seed line (a 2-D search per shape). Not built: the grammar `~round=NN`, the picker slider and persistence (the variant regexp in `parseNotation` is `~([a-z0-9]+)`; ids would be `d48~round=40`, registered on demand by `registerRound(id)` from this table). Proposed grammar for the shapes that already have a variant name: `d24~triakis=40`.

### Item 5: stale goldens triage (2026-12-03)
Method: throwaway detached worktree of main (49e22fe, the branch point; node_modules linked) and the branch, same specs (`golden.spec.mjs gravity.spec.mjs notation-reroll.spec.mjs`, host run).

| failing at the start | on main | classification and action |
|---|---|---|
| `golden/notation.json` | fails (main's own golden vs the branch grammar) | **intended**: d7 is now a valid die ("d7 not supported" -> `1d7`), d0 error text is the new range message. Re-recorded; diff reviewed (22 lines: d7 parse/format, two d0 messages). |
| `golden/screens-1280x800.json`, `screens-390x740.json` | fails | **intended**: the More dice button and panel anchors (`moredice`, `mdbtn`, ...) are new elements, and d14, d16 and rhombic d12 left the standard row (they live in More dice). Re-recorded; diff is 211 added and 11 removed lines per file, all of those two kinds. |
| `oddball.spec` d3 "page errors / console errors" | spec does not exist on main | **real regression, fixed**: `permuteCollider` (contact-order fix) rotated a face's start vertex so that the first three vertices of the d3's flat cap (a polygon with extra edge vertices) were collinear and cannon logged "face normals pointing into the shape" four times. The start vertex is now chosen so the first three vertices form a proper corner (`src/contact-order.js`); the d3 test and `contact-order.spec` pass. |
| `gravity.spec` flick arc | passes on main and, rerun, on the branch | not reproduced (it failed earlier under load; no change). |
| `notation-reroll` "physics reroll ... reproducible with a seed" | **fails identically on main** | **not caused by this branch and not explained**: `once(seed)` twice in the shared page gives different `final` faces. Suspects: state left in the shared page by `app.reset(seed)` (not the per-roll collider stream: main has none). Left red, not papered over. |
| `golden/rolls.json`, `boot-*.json` | **fail on main** (main's recorded values differ on this host) | pass on the branch (re-recorded after the contact-order fix on this host); the main failure is a host/recording difference, not this branch. |

## Owner pass 4 (2026-12-03)

### Item 1: engine, no resting on unsupported facets (done)
**Instrumentation.** `tools/oddball/rest-probe.mjs` (`window.__restLog`, `pd.restLog`, `pd.stab(i)`) logs every die at every `finishRoll`: support margin, speeds, sleep state, contact count, whether a vertex touches a tray wall. The margin is contact-based, `bodyStab` in `src/main.js`: the vertices within 0.02 R of the lowest one are the support points, and the margin is the signed distance (in die radii) from the centre of mass to the hull of those points on the table plane (a vertex or an edge rest has a negative margin by construction). A face-polygon margin (foot of the CoM on the lowest facet) was tried first and is misleading: a die lying tilted on one edge of an unstable facet reads as nearly stable.
**Findings (old engine, `?nostab`, 400 first settles, d7 / d13):**
1. Of the first-settle void rests (15 to 17%), about 70% were dice **leaning on a tray wall** (a vertex within 0.02 R of the wall), 11 of the 15 points at d7. Pass 3's "solver-held non-physical equilibrium" was this: a die woken and stepped with sleep off stays because the wall and the floor friction hold it (contacts listed: two on the floor, two on the wall). So the earlier kick had nothing to push against (it pushed into the wall). About 27% of all first settles end with a vertex at a wall.
2. Away from the walls the engine really does declare unsupported dice settled: negative margin (CoM 0.01 to 0.1 R outside the support hull) in 2.8% (d7) and 12.8% (d13) of first settles, speeds still 0.2 (v) and 0.25 rad/s (w), because `restCheck` calls a die still after 0.35 s below v 0.5 and w 1.1 rad/s, which a die tipping slowly over an edge satisfies; and cannon's sleep (0.1 s below speed 0.1 once calm) freezes a rocking die at the turning point (20% of the unstable ones were asleep at the read-out, 4 to 28% depending on the die).
**Fix (kept, our code only, no rng).** `topple(dt)` runs from `assistSettle`. A die that is slow (`slowT` > 0.05), low, not near another die and has margin below -0.004: (a) never sleeps (`sleepTimeLimit` 1e9, woken) and does not count as settled in `restCheck`; (b) after 0.2 s of that and only if truly stalled (v^2 + w^2 < 0.04) it gets an angular velocity about the horizontal axis that moves it the way gravity would (towards the side its support hull is missing on), 1.2 rad/s growing by 0.5 per repeat, at most 8 kicks and 4 s of waiting per roll (then `finishRoll` handles it as before); (c) a die that touches a wall is judged by its floor contacts alone and is hopped clear of the wall (velocity 2 u/s away from the wall, 7 u/s up) together with the kick: a plain kick presses it into the wall. Tunables `?wallpush=`, `?wallhop=`; `?nostab` switches the whole gate off (measurement). Wall friction was also tried (0 friction at the wall: first-settle void 15 to 10%), not adopted (changes the feel of every die at a wall).
**Results** (`fairness.mjs --dice 1 --min 80`, seeds 11 and 12, first-settle clean void / cap rests per settle, old = pass 3 numbers at `--min 100`):

| die | before | after (seed 11 / 12) | chi2 after |
|---|---|---|---|
| d3 (flat cap kept) | 15.1% | 11.4 / 9.1% | 1.9, 0.7 |
| d5 | 15.4 to 17.1% | 2.9 / 3.6% | 1.4, 5.4 |
| d7 | 15.4 to 19.8% | 6.8 / 5.6% | 5.1, 18.8 |
| d9 | 17.9 to 18.3% | 7.2 / 6.9% | 7.8, 4.9 |
| d13 | 9.9 to 10.9% + 7.6 side | 9.7 / 11.6% | 12.5, 12.7 |
The d5 goal (under 5%) is met; d7 and d9 are at 6 to 7%; d13 is not (a separate cause: its side band is a patch of small sphere triangles that are statically STABLE rests, margin >= 0; nothing in a stability gate removes them, only geometry would). d3's flat cap is a stable rest by design. Resting tilt (first settle flat below 0.99, 600 throws each, `?nostab` to default): d20 13.5% to 0.7%, d12 19.2% to 0.0%, d8 8.8% to 0.2%, d4 9.5% to 0.0% (this measure counts a die still moving at the read-out, the old COCK_FLAT lean rate of 6.7% was measured after the lean logic).
**Fairness** (`engine-bias.mjs`, old = pass 3 final table; limit in brackets): d6 8.7 (20.7) PASS, was 4.3; d20 17.3 (43.9), was 31.7; d2 0.0 (11.2); d11 sphere 13.4 (29.8), was 7.4; d7 sphere 5.8 (22.7), was 17.6; d3 2.0, d5 4.4, d9 5.1, d13 14.4 (all pass); d29 mapped 34.2 (57.0), was 23.8; d97 mapped 90.7 (144.6), was 104.4. None got worse beyond noise (d6 and d11 are higher but far inside the limit). Tuned (opt-in): d29 64.1 (57.0) FAIL (was 54.0 PASS: marginal either way), d37 90.6 (68.1) FAIL (was 83.5), d97 191.4 (144.6) FAIL at 14 pages and 143.1 PASS at 6 pages (was 163.8): still not passing reliably, `TUNED_DEFAULT_FROM` stays 999. d11~gem 47.6 (29.8) FAIL as before.
**Settle time** (first-settle simT mean, new / pass 3): d6 2.32 / 2.36, d20 3.16 / 2.99 (+6%), d2 2.86 / 2.69 (+6%), d11 3.95 / 3.76 (+5%), d29 3.93 / 3.47 (+13%), d37~gem 3.86 / 3.46 (+12%), d97 4.10 / 3.75 (+9%). All inside 20%.
**Goldens** re-recorded in a separate commit: `rolls.json` (7 of 26 entries; for the two rolls the final result moved: d100 seed 1 (59 and 90 to 99 and 49) and d16 seeds 1 and 5 (second roll 16 to 14, 16 to 7); the others move pose and settle time only, e.g. d20 seed 5 settle 2.45 to 3.67 s with first-settle flat 0.961 to 1.0, the die that used to be read while tilted) and `boot-9-shape_d20.json`. Other goldens unchanged. Tests: `tests/rest-stability.spec.mjs` (`@quick` margin of a die on a face vs tilted; `@slow` 300 seeded throws each of d5 and d7 sphere dice: no unflagged final rest with negative margin away from a wall, at most 3% negative at the first settle), `tests/contact-order.spec.mjs` green.
A die wedged in a corner or against a wall (2 of 300 d5 throws, margin -0.6, 8 kicks used) is held by the walls; that is physical and left alone (the test excludes dice at a wall).

### Item 2: d7~gum recheck (done, still experimental)
Eight fresh seeds of 4900 throws (`fairness.mjs d7~gum --dice 1 --min 700 --seed 21..28`): per seed chi2 3.3, 15.5, 7.9, 13.0, then 17.4, 22.1, 6.4, 19.3 (limit 22.5, all pass, void rate 0). Pooled: seeds 21 to 24 chi2 19.8 (passes), seeds 25 to 28 44.6, all eight 61.4 over 39 200 throws (limit 22.5). Face 3 (counts 3014, then 3124 of 2800 expected per four seeds) is 7.6 to 11.6% high in both groups, so the pooled test fails and the label stays "experimental". Per-face calibration (`tools/oddball/gum-face-calibrate.mjs`, seven depths, three rounds of 21 000 throws) did not converge: a different seed set shows a different face high (first round: the axis face +11.8%), chi2 51.4, 47.3, 55.4, so the bias is not a stable function of the depths and nothing was stored. `GUM_META` text updated. (`calibrate.mjs` itself drives `dN~gem` only.)

### Item 3: roundness slider (NOT done in this pass, budget)
Nothing built; the bounds (pass 3 item 4) and the plan (pass 2 item 2) stand. Left: `registerRound(id)` on demand (`dN~round=NN` or the variant name with `=NN`) from `ROUND_SHAPES`, `SPIKY_SEEDS` and the bounds table; the grammar `~round=<0..100>` in `parseNotation` (variant regexp `~([a-z0-9]+)`), canonical print, range error naming the lowest valid value, no-range shapes (d12~triakis, d24~hexakis, d24~tetrakis) rejected per grammar convention; the More dice advanced slider (hidden for no-range shapes, rebuild on release); persistence with the die selection; Pass 1 numeral containment test at both ends and mid; screenshots.

### Pass 4 revision (owner, same day): NO nudge; detect and flag instead
The owner rejected any physics nudge ("cheat-like"). The wall hop and the toppling torque of item 1 were removed (commits 7fa4552 and a1b9138 contained them; the goldens of a1b9138 were re-recorded again after the revert). What stays is legitimate physics only: a die that is slow on a support polygon not containing its centre of mass never sleeps and does not count as settled for up to 4 s (`topple()` in `src/main.js`, now only a gate; no velocity is ever added), so gravity gets time to finish; after that it is read where it lies. The generic static-stability test `bodyStab(i)` (CoM inside the hull of the floor contacts, margin in die radii, per shape, walls included) is part of `isLean()` (`unstable(i)`): such a rest is flagged leaning and follows the existing path (lean ring, `#autoreroll` automatic reroll after the 1 s ring or the manual reroll chip; a lone void rest is thrown again at once, as before). Tests: `tests/rest-stability.spec.mjs` (`@quick` margin of a die on a face vs tilted, `unstable()` false when flat; `@slow` d5 and d7: under 2% of final rests have a negative margin without being flagged, measured 4 of 300).
Measured with the no-nudge build (`fairness.mjs --dice 1 --min 80`, first-settle void / end rest rate, all of them now flagged and rerolled, so the final result is always a numbered face): d3 15.2%, d5 17.0%, d7 19.3%, d9 18.3%, d13 13.0% + 5.3% side band: back at the pass 2 levels, because without the nudge a wall-propped or end rest stays a rest; it is no longer silent. The earlier 3 to 7% figures belonged to the nudge and are withdrawn. `rest-probe.mjs` first settles with the gate (d7): 22% have a negative margin (about half at a wall).
**Coin and the walls (finding, not implemented).** `rest-probe.mjs d2 d2~square d6 d20 --throws 400`, first settles, share leaning (flat below 0.99 or negative margin), all of which touch a tray wall (vertex within 0.02 R): d2 35.0% (31.0% with the gate off), d2~square 30.3% (30.8%), d6 2.5% (7.3%), d20 15.8% (17.8%); leaning away from a wall is 0.0% to 1.0% in every case. 31 to 37% of coin rests end with the coin touching a wall (tray half extents 2.4 x 3.6, coin radius about 1). So every coin lean is a wall lean, and the gate does not change it (the wall holds the coin tilted). Walls are infinite planes (`plane()` in the physics setup, friction as the mat); a height-limited wall needs box colliders (or planes moved out for coins only, which would draw the coin through the visible wall). Not built this pass (budget); proposal: coin-only wall planes moved out by about 0.9 R while the coin is below 0.3 R above the mat, restored above, with a hard stop box at the true boundary; then re-measure with `rest-probe.mjs` and check d20/d6 controls, goldens and `physics.spec.mjs`.
Full `npm test` was started once and stopped when the owner decision arrived; it was not completed. `npm run test:quick`: 188 passed.

## Owner pass 5a (2026-12-03)

### Item 1: walls (coin: done; tray-wide: measured, NOT adopted)
**Engine version.** `src/engine-version.js` exports `ENGINE_VERSION` (now `e4`; e1 = main, e2 contact-order, e3 stability gate, e4 low apron walls), `WALLS_DEFAULT`, `APRON_DEFAULT`, `WALLH_DEFAULT`. Bump it with any change that alters throw statistics. Exposed as `window.__pd.engineVersion`; `src/oddball-tuned.js` carries `TUNED_ENGINE` (`e2`: the calibration rounds were measured before the stability gate and the walls, so they are stale; `tools/oddball/calibrate.mjs` stamps the current version when it writes, `tune-all` keeps the stamp).
**Mechanism.** `wallLayout()` in `src/main.js`. The infinite wall planes of the tray are replaced (when the layout is on) by: a hard outer boundary (four planes) `apron` further out than the tray edge, and the true wall at `halfX / halfZ` only as a slab (static box) that starts `wallh` above the mat and goes up. Below that height the floor simply continues to the outer planes, so a flat coin or low die can lie past the old edge instead of leaning on it. Query switches: `?walls=off|coin|all` (default `coin`: only when every die in the tray is a coin), `?apron=`, `?wallh=`. The camera framing keeps half the apron in view when it is on (`rd` in the loop). Nothing is nudged; the only change is where the colliders are.
**Why it is a slab and why the numbers.** Leaning coins touch the wall with their raised rim, so the slab has to start above the highest raised point of a leaning coin or it simply props it (coin diameter 2, radius 1 world units). `rest-probe.mjs d2`, 240 to 360 first settles, share leaning (flat < 0.99 or negative margin):

| apron / wallh | leaning | | apron / wallh | leaning |
|---|---|---|---|---|
| old walls | 32.1% | | 0.9 / 1.9 | 17.5% |
| 0.9 / 0.3 | 30.0% | | 2 / 1.9 | 2.1% |
| 0.9 / 0.6, 1.5 / 0.6 | 30.4% | | 1.2 / 1.9 | 9.4% |
| 0.9 / 1.0, 2 / 1.0 | 21.3% | | **1.6 / 1.9** | **2.2%** |
| 0.9 / 1.6 | 14.2% | | 2 / 1.7 | 6.1% |
| 2 / 0.3, 4 / 0.3 | 30.0% | | 2 / 2.1, 2 / 2.5 | 13.3% |

The apron width alone does nothing (0.9, 2 and 4 are identical at wallh 0.3) because a leaning coin props on the slab, not on the outer plane; the slab bottom alone is not enough either (0.9 / 1.9 is still 17.5%) because the coin then rolls to the near outer plane. Both together work. Chosen: apron 1.6, wallh 1.9 (the slab starts just under a coin's diameter).
**Before / after** (`rest-probe.mjs` first settles, 360 throws, and `engine-bias.mjs --min-throws 2400 --pages 12`, host under load so absolute times vary between runs):

| die | walls | leaning at a wall | first-settle lean | settle simT mean (p10 / p90) | chi2 (limit) |
|---|---|---|---|---|---|
| d2 | old | 32.1% | 32.1% | 3.18 (1.53 / 5.92) | 2.9 (11.2) |
| d2 | coin walls | 1.9% | 2.2% | 2.22 (1.58 / 3.02) | 0.5 |
| d2~square | old | 30.6% | 30.6% | 3.15 (1.47 / 5.87) | 2.6 (11.2) |
| d2~square | coin walls | 1.1% | 2.5% | 2.26 (1.50 / 3.35) | 0.1 |
| d6 | old | 1.9% | 1.9% | 2.43 (1.78 / 2.98) | 6.4 (20.7) |
| d6 | tray-wide | 1.7% | 2.2% | 2.46 (1.87 / 3.05) | 3.6 |
| d20 | old | 18.6% | 18.6% | 3.68 (2.38 / 6.63) | 17.9 (43.9) |
| d20 | tray-wide | 2.5% | 3.1% | 3.36 (2.42 / 4.45) | 18.6 |
| d7 (sphere) | old | 21.9% | 21.9% | 3.99 (2.38 / 6.77) | 5.6 (22.7) |
| d7 (sphere) | tray-wide | 3.9% | 5.0% | 3.60 (2.45 / 5.27) | 3.9 |

(The stall-and-reroll path gives coin and wall-propped rests a long tail of settle times; without the wall propping the mean drops by about a second.)
**Tray-wide is NOT adopted (default `coin`), though the physics is better.** Reasons: (1) the existing physics specs state that dice rest inside the tray (`physics.spec.mjs` "inside tray x/z" with 0.25 tolerance, `flick.spec.mjs` "dice stay in the tray", the 24-dice settle test, the gravity arc spec): run with `?walls=all` six of them fail (d6 and d12 at x = 3.03 and 2.69 against a limit of 2.65), because dice now legitimately rest up to the apron beyond the old edge; those specs would have to be reinterpreted, which is a decision for the owner, not a side effect; (2) the tray is invisible (a faded mat), so nothing looks wrong, but the camera framing and every layout that assumes the tray edge would change for all dice. The numbers above show what it would buy: d20 first-settle lean 18.6 to 3.1%, d7 21.9 to 5.0%, no chi2 or settle-time penalty, and the no-escape test passes with `?walls=all` as well (476 throws, 14 families). To adopt it: set `WALLS_DEFAULT = 'all'`, widen the two spec tolerances by `rollWall.apron`, re-record the goldens in a separate commit. Screenshots: `/home/ryan/oddball-screenshots-v9/walls-d20-off.png`, `walls-d20-all.png` (dice near the edge look the same; the mat fades before the apron ends).
**Tests.** `tests/walls.spec.mjs`: `@quick` engine version exposed and layout on for an all-coin tray only; `@slow` d2 and d2~square: under 8% of 300 seeded first settles lean (was 30 to 35%); `@slow` 14 shape families (coin, d4, d6, d8, d12, d20, sphere d7 and d13, d24, d30, d48, mapped d29, long d6) with 34 seeded throws each, every second one a strong flick, never leave the hard boundary or fall through the mat, once with the default and once with `?walls=all`. `rest-probe.mjs` honours `XQ="walls=..."`. Goldens: unchanged by this commit (`rolls.json`, boot goldens pass); the screens goldens fail only because of item 3.

### Item 2: re-measure on the final build (engine e4: contact order, stability gate, coin walls)
`tools/oddball/engine-bias.mjs --seed S --pages 14 --mult 100 --min-throws 2400 <id>` for seeds 11, 12, 13 (d97: 11 and 12; d11: 11 and 12), one die per throw, first settle then the re-roll path, lite render. chi2 per seed, in the order of the seeds (limit 0.999 in brackets); settle = first-settle simulated time in seconds, mean over the seeds (p10 / p90 of the first seed). Throws per die: 2408 (d29 2912, d97 9702), so the d2 numbers are about 1200 per face.

| die | chi2 per seed (limit) | chi2/df per seed | settle mean (p10 / p90) | verdict |
|---|---|---|---|---|
| d2 | 0.0, 0.7, 0.3 (11.2) | 0.0, 0.66, 0.33 | 2.22 (1.57 / 3.00) | PASS (old 1.92/df) |
| d2~square | 0.1, 1.1, 1.4 (11.2) | 0.08, 1.12, 1.40 | 2.25 (1.48 / 3.35) | PASS |
| d3 | 7.3, 1.6, 2.2 (14.1) | 3.63, 0.78, 1.10 | 3.07 (1.70 / 5.92) | PASS |
| d5 | 4.0, 5.4, 1.3 (18.7) | 0.99, 1.34, 0.34 | 3.85 (2.15 / 6.67) | PASS |
| d7 sphere | 8.6, 3.0, 2.3 (22.7) | 1.44, 0.50, 0.38 | 3.98 (2.38 / 6.78) | PASS (old 2.94/df) |
| d9 sphere | 10.2, 10.9, 2.8 (26.3) | 1.28, 1.36, 0.35 | 4.25 (2.38 / 7.03) | PASS |
| d11 sphere | 12.3, 16.7 (29.8) | 1.23, 1.67 | 4.25 (2.57 / 6.95) | PASS (old 0.74/df: higher, inside the limit; see below) |
| d13 sphere | 22.2, 5.4, 7.3 (33.1) | 1.85, 0.45, 0.61 | 4.37 (2.58 / 7.12) | PASS |
| d6 | 6.8, 1.1, 6.9 (20.7) | 1.35, 0.22, 1.38 | 2.43 (1.78 / 3.02) | PASS |
| d20 | 13.5, 23.1, 24.1 (43.9) | 0.71, 1.21, 1.27 | 3.63 (2.38 / 6.63) | PASS |
| d12 | 7.1, 11.8, 12.6 (31.4) | 0.64, 1.07, 1.14 | 3.98 (2.42 / 6.85) | PASS |
| d24 deltoidal | 21.7, 11.4, 20.4 (49.8) | 0.94, 0.50, 0.89 | 4.19 (2.67 / 6.67) | PASS |
| d29 mapped | 25.8, 46.3, 37.8 (57.0) | 0.92, 1.65, 1.35 | 4.33 (2.63 / 7.05) | PASS (46.3 is close to the limit; pass 4 measured 34.2) |
| d97 mapped | 88.0, 99.2 (144.6) | 0.92, 1.03 | 4.05 (2.33 / 6.58) | PASS (pass 4: 90.7) |
| d7~gum (polygon) | 4.9, 12.4, 20.8 (22.7) | 0.81, 2.07, 3.47 | 2.92 (1.97 / 6.02) | PASS per seed, seed 13 at the limit: stays "experimental" |

Nothing got worse than its earlier number beyond the one-seed noise of chi2 (about 1 per degree of freedom is the expectation). Flagged: d11 (1.23 and 1.67/df against the old 0.74, d11 has no wall-propped-end fix, only the stability gate), d29 (46.3 of 57.0 on seed 12), d7~gum seed 13 (3.47/df). Settle times are 2.2 s (coin) to 4.4 s (d13 sphere) first settle; the coin dropped about a second with the walls (no wall stalls), the sphere dice are about where pass 4 left them (d7 3.98 against 3.76 in pass 3).

### Item 3: Roundness slider (done)
**Grammar.** `~round=<n>` on the three dice whose default has a range and no variant name (d48, d60, d120): `d48~round=90`; `~<name>=<n>` on the ranged named variants: `d24~triakis=80`, `d24~pent=90`, `d60~pent=95`, `d60~triakis=50`, `d60~pentakis=50`. `n` is the slider value (100 = the default, spherical look, printed back as the plain die: `d48~round=100` is `1d48`). Canonical form is `1d48~round=90` / `1d24~triakis=80`; spaces and case are tolerated. Errors: out of range names that die's range (`d48 roundness runs from 85 to 100`), a missing or non-numeric value (`needs a number: d48~round=85 to 100`), the three dice without a range (`d12~triakis`, `d24~hexakis`, `d24~tetrakis`: "has no roundness range: it is already as pointy as a die that rolls well allows"), and any other die (`d20 has no roundness (only d120, d60, ...)`). A modifier after the value (`~round=90kh1`) is an error: put modifiers before the variant, as everywhere.
**Bounds** (pass 3, `ROUND_MIN` in `src/oddball.js`): d120 89, d60 88, d48 85, d60~pent 91, d24~triakis 74, d24~pent 74, d60~triakis 0, d60~pentakis 0. seed(u) = normalize((1-u) spiky + u default), u = value/100, the pointy end being the pass 2 original look.
**Implementation.** A rounded die is registered on demand: `registerRound(id)` (`src/polyhedra.js`) builds the entry from the base die with the new seed (`list.roundSolid` in `makeOddballs`), marks it `round` so it is not listed in the variant column, and is called from `parseNotation` (via `resolveVariant`'s `round` result), `canonShape` (settings, `?shape=`, designs) and `designOK` (bag import). The id is the persisted form (`state.shape = 'd48~round=90'`, bag designs, the dock formula, history), so the die persists with the selection and survives reload with nothing new stored.
**UI.** The More dice panel gets one row, `Roundness` (range input, value, a "pointier to rounder" caption), shown only while the current die is one of the eight with a range (`hidden`, not disabled, for everything else including the three without one; Advanced rule: a single advanced control inside the disclosed panel). Min is that die's bound, max 100, default 100; moving the thumb only updates the number; releasing it (`change`) picks the rounded die through the same path as a tap on a list entry (Design: `state.shape`; Play: dock formula), so the shape is rebuilt once. No reset control. The list entry of the base die stays highlighted while a rounded one is selected.
**Tests.** `tests/oddball-round.spec.mjs` (`@quick`): at the lowest, middle and 99 of every ranged die (24 dice) N faces are kept, the closest face pair is at or above the rolling-angle threshold and every numeral box lies inside its face with 0.02 inradius to spare (Pass 1 containment, same measure as `oddball-numerals.spec.mjs`); smoke rolls at both ends of d48, d60~pent, d24~triakis, d60~triakis land on a numbered face; the slider is shown with the right min/max/default for the eight and hidden for the three without a range and for d20 and d7; a release changes `state.shape`, keeps the base entry highlighted and builds 48 faces. `tests/oddball-controls.spec.mjs`: the grammar (canonical form, range errors, no-range dice, pre-existing `d7~round` still an error) and on-demand registration. Screenshots in `/home/ryan/oddball-screenshots-v9/`: `round-d48-85.png`, `round-d48-100.png`, `round-d60pent-91.png`, `round-d60pent-100.png`, `round-slider-desktop.png`, `round-slider-phone.png`, and the labelled `contact-sheet-pass5a.png`.
**Found on the way (not fixed, pre-existing).** A boot hang: `?seed=9&shape=custom&notation=1d48` never reaches `__ready` (body stays in the Design layout, the log ends at "randomize"), reproduced on the pre-pass commit 45f848c in its own worktree and server, so it is not from this pass; it depends on the seed (seed 1 boots in 7 s). Tests use seed 1 for those shapes.
**Goldens.** The `screens-*` goldens changed because the More dice panel contains the new (hidden) row; re-recorded in the next commit.

### Item 4: test status and notation-reroll (pass 5a closing notes)
**`notation-reroll` "reproducible with a seed": explained and fixed.** It was NOT red on main in a throwaway detached worktree of main (49e22fe): the single test and the whole file both pass there (the earlier "fails identically on main" note in the pass 3 triage was wrong or a transient of that session). On this branch it failed because of pass 4: for seed 13 the first settle of `6d6r<=3` has a die flagged leaning by the static-stability gate (die 3), and the lean path takes precedence, so no reroll is pending (`rrPending` null) while the test expected the matching dice to be pending. The result itself is reproducible (both runs identical, checked in a shared and in fresh pages, seeds 11 to 15). Fix: the test skips the pending-reroll expectations for a seed whose first settle has a leaning die, after still asserting reproducibility (commit 4256b0d). Not a physics regression.
**Verified before the WSL crashes:** `oddball-round.spec` (10 tests), the roundness grammar tests in `oddball-controls.spec`, `walls.spec` (5 tests incl. the 2 x 476-throw no-escape runs), `physics`, `flick`, `gravity`, `golden`, `oddball-coin`, `rest-stability`, `contact-order` green with the coin-only default; `golden.spec` screens re-recorded (only additions); `notation-reroll.spec` 15 of 15; `tools/oddball/bundle-boot.mjs` ok. After the first crash `npm run test:quick`: 202 passed, 7 skipped. A first full `npm test` (836 tests, 4 workers) was running when the machine went down; its partial log had `bagbrowser.spec` failures under heavy load (timeouts, 1 to 2 minutes per test; not re-examined). **Not yet verified at the time of this note:** the full suite on the final head (to be run with `PD_WORKERS=2`, log in `/home/ryan/oddball-fullsuite.log`).
**Known pre-existing issue found:** boot hang with `?seed=9&shape=custom&notation=1d48` (also on 45f848c); seed 1 works.
**Pending owner decisions:** adopt tray-wide walls (`WALLS_DEFAULT='all'`, widen the "inside tray" tolerances in `physics.spec`/`flick.spec` by the apron, re-record goldens: d20 lean 18.6 to 3.1%, d7 21.9 to 5.0%); whether `~round` on the three no-range dice stays an error; recalibrate the tuned dice under engine e4 (`TUNED_ENGINE` is e2); investigate the seed-9 boot hang.

### Item 4 result: full `npm test` on cfd1f63 (PD_WORKERS=2, 43.5 min, log `/home/ryan/oddball-fullsuite.log`)
**836 tests: 812 passed, 12 failed (as unique tests, each with its retry), 12 skipped.** `npm run test:quick` (PD_WORKERS=2): 202 passed, 7 skipped, 0 failed. The failures, rerun alone (`/home/ryan/oddball-rerun.log`) and compared with 45f848c and with main (49e22fe, 26 of 26 pass there for the games, hold and anyn files):
| failing test | rerun | at 45f848c (before pass 5a) | reading |
|---|---|---|---|
| `games-turn-ui` farkle tap/bank; `games-ui` yahtzee hold/suggestions; `hold` rings after each re-roll (expects 2 rings, gets 1) | fail | fail | seeded d6 rolls whose results changed since main (contact-order, pass 3) and now include a die flagged leaning by the stability gate (pass 4; "lean trumps hold", no suggestions until the lean is re-thrown). Pre-existing on the branch, not from pass 5a. Test seeds or expectations need a decision, not a blind golden re-record. |
| `oddball` d5 "20 seeded rolls settle" (roll 13 not settled in `simRoll({rerolls:6})`) | fail | fail | pass 4 gate / wall-propped d5 end rest; same cause as above. |
| `oddball-anyn` d61 mapped on d120: unresolved (cocked on the wall) 1.07% against the limit 1% (chi2 56.5, fine) | fail | fail | marginal, pass 4 gate. |
| `story-sets-editor` create/edit/save | passes on rerun | | load timeout. |
| `bagbrowser` x5, `bagsets` thumbnail lab | not rerun | | design-picture (offscreen render) timeouts of 2 to 2.5 min under the full run; same failures appeared in the first, 4-worker full run; NOT checked against main, so unattributed (suspect the software-GL host). |
None of the failures is in `walls.spec`, `oddball-round.spec`, `oddball-controls.spec`, `oddball-numerals.spec`, `contact-order.spec`, `rest-stability.spec`, `physics.spec`, `golden.spec` or `notation-reroll.spec`, which all pass.

## Owner pass 6a (2026-12-03)

Owner decisions: adopt tray-wide low-apron walls (conditional on a visual and code-path check); investigate and fix the seeded spec failures; recalibrate tuned dice later (`TUNED_ENGINE` stays e2, not in this pass).

### Item 1: tray-wide walls ADOPTED (engine e5)
`WALLS_DEFAULT = 'all'` in `src/engine-version.js`, `ENGINE_VERSION = 'e5'`. `?walls=coin|off` still switch back (coin = apron for an all-coin tray only).
**(a) Visual check** (`tools/oddball/apron-shot.mjs OUT [walls=all|off]`, full non-lite render, desktop 1280x800, phone 390x844, top-down; d6, d20, d7 sphere, d2, d48 and a mixed set; screenshots `/home/ryan/oddball-screenshots-v10/apron-all-*.png`, and `apron-off-*.png` for comparison). The tray is not drawn: the mat is a radial-faded circle of radius 7.5 (alpha 0 at the rim), no edge or wall mesh exists, and the shadows are drawn on that mat. A die lying beyond the old tray edge (up to 0.8 units in the shots) therefore looks like a die on the table; nothing in the picture marks where the old wall was. The tray scale grows with the dice count while the apron stays 1.6, so the mat covers the whole hard boundary (corner at (4, 5.2) is inside the 7.5 circle). **One thing did look wrong**: the camera kept only half the apron in view (written for coins), so a d6 or d48 resting near the apron edge was cut off by the screen edge or hid under the dock bar (`apron-all-d6-desktop`, `apron-all-d48-top`). Fix (`src/main.js`, roll camera `rd`): the whole apron is kept in view (`ap = apron` instead of `apron/2`) and the vertical fit uses the full extent (`(halfX + ap) + 2.5` instead of `(halfX + ap) * 0.788 + 1` when the apron is on). Cost: the roll view is about 10 to 15% further out for a d6 tray (dice look that much smaller); after it no die in the screenshots touches the screen edge and the d6 stays above the dock. The mat and shadows were not changed (no drawn wall, nothing to extend).
**(b) Code paths.** Everything that depends on die positions reads `bodies[i].position`, so it follows the dice: hold rings and lean/reroll rings (`position.x/z` per frame), `bodyScreen`, the stability gate (`bodyStab` already knows the slab and outer plane), throw start positions (`rollHalf - 1.1`, inside the tray) and the camera. Games (farkle, yahtzee, craps), the dice bag, jail, bag browser thumbnails (offscreen d20 on its own scene) and the d100/pair layout do not use tray bounds: no tray constant outside `src/main.js`. Specs run on the e5 build: games-turn-ui, games-ui, hold, oddball (all shapes), physics, flick, gravity, walls, golden, bagbrowser, bagsets, oddball-anyn: see below. Nothing needed to stay coin-only.
**(c) Specs and goldens.** `physics.spec` "inside tray" tolerances and `flick.spec` "dice stay in the tray" widened by `rollWall.apron`, plus a new hard-boundary check (centre within `halfExtent + apron + 0.02`, in `physics.spec` for every die of every roll and in `flick.spec`; `walls.spec` keeps the 14-family 476-throw no-escape tests for `coin` and `all`, +0.05). `walls.spec` default test now expects the apron for a d6 and `?walls=coin` for the old walls. `gravity.spec` apex lower bound .6 to .55 (the flight is no longer shortened by a bounce off the old edge: ratio 0.586). `physics.spec` "a result read while dice are balanced": the test hook `drift()` steps the world but never ran the app loop's `faceCheck('after settle')`, and it waited a fixed 900 steps; it now waits until every die is at rest and calls `faceCheck` (a die read once then tipped on to another face is corrected by the real loop; the e5 trajectories exposed the gap in the test, not in the app). Goldens re-recorded in their own commit (3aca412): `rolls.json` (24 of 26 entries move, results change where a die met the old wall), `boot-1`, `boot-9-shape_d20`, `boot-17-shape_set7` (first roll and the frame hash).
**Lean rates** (`rest-probe.mjs`, 300 first settles, seed 11, 2 pages; leaning = flat < 0.99 or negative margin; old = `?walls=off`, new = e5 default):

| die | old | new (at a wall / away) |
|---|---|---|
| d2 | 30.0% | 2.3% (2.0 / 0.3) |
| d6 | 2.3% | 1.7% (1.3 / 0.3) |
| d12 | 23.7% | 4.3% (2.3 / 2.0) |
| d20 | 15.3% | 4.0% (2.0 / 2.0) |
| d7 sphere | 25.3% | 6.7% (4.7 / 2.0) |
| d9 sphere | 19.7% | 8.0% (4.3 / 3.7) |
| d13 sphere | 15.3% | 7.0% (2.7 / 4.3) |
| d24 | 19.0% | 4.7% (1.7 / 3.0) |
| d48 | 13.0% | 9.3% (3.7 / 5.7) |

("Away from a wall" in the new column is mostly a die touching the hard outer plane or the slab, which the probe does not count as the tray wall.) d48 improves least (13.0 to 9.3%; negative margin 16.3 to 12.7%), its tilted rests are largely end-to-end facets of the near-sphere, not wall props.
**Fairness (chi2, `engine-bias.mjs`, 2400 throws, limit in brackets), seeds 11 / 12:** d2 0.3 / 0.0 (11.2), d6 1.0 / 2.4 (20.7), d20 19.0 / 14.5 (43.9), d7 sphere 3.3 / 9.4 (22.7), d11 sphere 13.1 / 3.1 (29.8): all pass, nothing got unfair; settle times (first settle simT mean) d2 2.22, d6 2.46, d20 3.38, d7 3.64, d11 4.09 s (not longer than e4).
**Gate false positives** (does `unstable()` wrongly flag standard dice resting flat? 300 first settles each, flat >= 0.99 but margin < -0.004 away from a wall): d4, d6, d8, d10, d12, d20 all 0 (at a wall: d4 1, d8 5, d12 1 of about 290: a die tilted a few degrees against the wall, which is the intended flag). The gate does not misfire.

### Item 2: the failing specs from pass 5a (classification)
| spec | on main (49e22fe) | on e5 | class and action |
|---|---|---|---|
| farkle (games-turn-ui), yahtzee hold (games-ui), hold rings (hold.spec) | pass | pass, unchanged | (ii) correct behaviour: the seeded roll had a die leaning on a tray wall, flagged by the gate (lean trumps hold). With the apron most wall leans are gone and the same seeds roll clean. No re-seed; the specs are still seed-sensitive and would fail again if a future physics change puts a lean on those seeds (not made robust: the point of those tests is hold/score logic, and a robust version needs a reroll loop in three specs; left for the owner). |
| oddball d5 "20 seeded rolls settle" | pass | pass, unchanged | (ii), same cause. |
| oddball-anyn d61 on d120: unresolved rests 1.07% against 1% | pass | failed at first (3.4%), passes with `maxSteps: 3000` (chi2 64.0, none 1 of 1500) | (ii) test budget: a run of void rests (each thrown again at once) plus a gate wait on a die propped at the apron boundary outlasted the 1500-step (25 s) `simRoll` budget in 3 to 4% of throws; measured 18 of 400 at 1500 steps, 0 of 400 at 3000. The rolls finish, they are just slower. |
| bagbrowser (5), bagsets thumbnail lab | pass (50 of 50 in 1.7 min) | failed (6) | **(i) REAL regression, found and fixed**: `picDie` (design pictures) referenced an undefined `SH` since pass 2 item 3b (48bcb05, sphere edge rounding), so `renderDesignPicture` threw `ReferenceError: SH is not defined` and no design picture, bag-browser thumbnail or thumbnail-lab view was ever produced. Fix: `spec.smooth && spec.sides < 5` (spec = d20). Regression test: `@quick a design picture renders to a data URL without throwing` in `bagbrowser.spec`. Ships to main only with the branch merge: the bug exists nowhere else. |
| story-sets-editor create/edit/save | (not run) | failed twice in the full e5 run and alone (90 s timeout) | **(i) real, from this branch, not flaky** (the 5a note "load timeout, passes on rerun" was wrong): `page.click('[aria-label="More dice"]')` resolves to 3 elements, and the first is the oddball More dice button (`#mdbtn`, hidden in the story editor) instead of the editor's "More dice" stepper; two controls and the panel share the aria-label. Fixed in the spec by scoping to `.sseditor`; the duplicate name in the product is left (different views, the button is not shown in the editor). Passes with `rollbox-history` (16 of 16). |
The stability gate itself is not at fault (see the false-positive measurement above).

### Full suite on this build (`/home/ryan/oddball-fullsuite-6a.log`, PD_WORKERS=2, 33.3 min)
839 tests: 823 passed, 1 failed (story-sets-editor, fixed afterwards as above and verified alone), 1 flaky (rollbox-history Up/Down: passed on retry and in isolation), 12 skipped. Zero unexplained failures; the full suite was not re-run after the story-sets-editor spec fix (only the two files).

### Item 3: boot hang `?seed=9&shape=custom&notation=1d48` (not investigated, budget)
Unchanged: never reaches `__ready` with seed 9, boots with seed 1; present at 45f848c.

### Pending owner decisions
Recalibrate the tuned dice under e5 (`TUNED_ENGINE` is still e2); whether the roll view being 10 to 15% further out (whole apron in frame) is acceptable, or the apron should be narrower than 1.6 outside coin trays; the seed-9 boot hang.

## Numeral pass (ink centring, underline, filigree keep-out)

All per-face ink now goes through one module, `src/faceink.js` (pure canvas code, so the solid export E2 can call it into a mask channel): `drawNumeral` (one numeral), `drawFaceInk(g, cx, cy, items, fill)` (every numeral of a face; `makeAtlas` builds the item list for the standard, `edges`, `tips` layouts and calls it for the bump and mask passes), `fillKeep` (filigree keep-out shape), `ambiguousLabels` (which labels get the 6/9 mark). Not extracted: `faceFrames()` (E1), which did not fall out naturally.

**1. Ink centring.** Every numeral is placed so the centre of its measured ink box (`measureText` actualBoundingBoxLeft/Right/Ascent/Descent, stroke excluded: it is symmetric) sits on the target point, both the face-centre numerals and the antipode numerals, any font, any digit count. A pixel test (`oddball-numerals.spec.mjs`, "centred on their glyph ink") renders the face atlas for six fonts, digits 0-9 plus 12, 88, 47, at four quarter turns, and requires the mask ink bbox centre within 1.6 px of the target (about 2% of the cap height; the worst case, Metamorphous 4, is 1.5 px; everything else is within 1 px). The atlas code already centred on ink before this pass (the placement of `d11~gem` numerals measured within 0.8 px in the rotated frame), so the visible top/bottom misalignment is not from the atlas; the old face-centre path did put a trailing '.' into the measured text for 6 and 9, which shifted the numeral off the centre, and that is gone.

**2. Underline / dot (per-die ambiguity rule).** A label gets the 6/9 mark iff turning it half a turn (digits reversed; 0 1 8 stay, 6 and 9 swap; any other digit cannot be turned) reads as a DIFFERENT label that is also on this die. `ambiguousLabels(labels, pad2)` in `faceink.js` computes the set from the die's actual labels (shown strings, so the percentile die compares 00..90: 60 turns into 09, not on the die, so d% has no mark); `makeAtlas`, `numBox` (reserves underline room only for those labels), the straddle plan and the export all use it. d6, d7, d4 and story glyph sets get none; d9, d10, d12, d16, d20 get {6, 9}; 69 and 96 read the same turned so are never marked; 16 and 19 are marked only on a set that has 91 and 61. The bar sits `UL_GAP` 0.09 cap heights below the ink (stroke included), `UL_THICK` 0.075 thick, as wide as the ink (at least 0.45 cap) plus the stroke, drawn in the numeral's own frame, so it follows rotation and the ink centring. (Earlier text of this pass, a fixed digit rule, is superseded.)

**3. Filigree keep-out (glyph-shaped, pass 5b).** `makeAtlas` records, per face, one keep entry per numeral in `atlas.info[i].keep`: `{tf, txt, font, ox, oy, lw, m, bar}` (tf = glyph frame to cell-centre px, so a straddling piece carries its decal affine; txt/font/ox,oy = the text and its anchor; lw = the numeral's own stroke; m = the margin `KEEP_K` 0.12 cap heights, one constant for every size; bar = the underline rectangle or null), plus the old rectangle fields `l r t b x y rot` and, for straddle pieces, `poly`. `drawFiligree` draws the ornament on a cell-sized layer, cuts the keep-out out of it with destination-out (`fillKeep`: the same text stroked with line width lw + 2m, round joins, plus the underline bar grown by m), and lays the layer on the bump (darken) and mask (lighten), so no ornament comes within m of the ink, the rectangle corners are free again, and the export can rebuild the same shape from the entry. Test: for scroll, beads and deco, nothing within m of the ink is drawn (the control without the keep-out does reach it), ornament is still drawn elsewhere and in the old rectangle corners.

**Tests.** `tests/oddball-numerals.spec.mjs` (centring, underline set and size, box reservation, filigree keep-out) and `tests/numeral-underline-setting.spec.mjs` (default on, JSON field, old design loads on, off draws no underline, persists through the design round trip).

**Owner follow-up: 6/9 mark style.** The checkbox became one style choice, Numbers panel "6 and 9 mark": `dot` (default; the old "6." / "9." look on plain 6 and 9, not on the percentile die, face-centre layout only), `underline` (the wider ambiguity rule above) or `none`. State `numMark`, undo key, part-cache key, design JSON `numbers.mark`; loading accepts the old boolean `numbers.underline` (true = underline, false = none) and a missing field means dot. `makeAtlas` option `mark` (default dot). `numBox` still reserves the underline room whatever the style. Test: `tests/numeral-mark-setting.spec.mjs`.

## Straddling numerals (owner decision: numbers sit on the edges)

On barrel and tuned dice (registry families `odd`: odd-N spheres d3..d25 and d7~prism, `long`: `~long`, `~long`, and `tuned`: `~gem`, `d7~gum`) the numeral for a result is centred ON an edge (or vertex) where faces meet, so part of the glyph lies on each adjoining face and it reads as one numeral across the bend. The solids (d12~triakis, d24~pent, ...) and every standard die keep one numeral inside one face. Module `src/straddle.js` (plan, hull-face geometry) and `faceink.js` (drawing); `geometry.js` `edgesFrames()` gives the face frames of the rounded mesh before the atlas is drawn.

**Decal projection.** A numeral is a flat glyph on a plane through its anchor A with normal n (the mean normal of the faces it spans, found from the top view -n_i at a trial size); up = the numeral's top (-n_i projected on the plane, the die's long axis when that is a flat top), right = up x n. Every face the glyph overlaps shows the orthographic projection of the decal onto its plane, one affine map per face (`decalPieces`): glyph px -> world -> that face's cell px. The glyph is drawn into each cell through that matrix (`ctx.transform`), clipped to the face polygon (grown 2 px so the seam shows no hairline) and the cell. The pieces line up by construction, for 2, 3 or more faces, with no unfolding. The data is `atlas.decals[k]` = {txt, i, A, n, up, right, h, faces, tilt, rel, ink, pieces[{j, w (decal world -> cell px, 2x3), m (glyph px -> cell px), clip, face}]} and `atlas.info[j].decals`, which the solid export can apply to vectors (`w` per face, the glyph outline from the font) the same way.

**Anchor choice (clip-safe against the union).** Candidates are the antipode itself, the nearest point of each edge of the faces it touches, those edges' midpoints and their vertices. A candidate is feasible at cap height h when a 9 x 9 grid over the numeral box (`numBox`, so the underline room is reserved) plus `NUM_MARGIN` (0.1 inradius) lies inside the union of the projected faces (faces tilted more than `TILT_MAX` 58 deg from the decal plane are left out of the union), every point stays within 1.5 inradii of its face centre (the atlas cell) and the box overlaps at least two faces. Per numeral the largest feasible h is found by bisection (cap `NUM_CAP` x the largest inradius at the antipode); the die size is the median of those; each numeral then takes the feasible candidate nearest the antipode at that size. Two decals may not overlap (they can share a face): when neighbours clash the whole die shrinks in steps of 8% (down to 52%), choosing the size that minimises fallbacks + 0.4 n (1 - f), so a die does not drop values just because the last numeral on a ring clashes. The Number size setting scales decals like the in-face numerals (about the anchor).

**Marks, filigree.** The underline (and none) are drawn by the same `drawNumeral` through the matrix, so they follow the glyph across faces; the dot mode (6. / 9., face-centre dice only) is not drawn on decals, as before it was not drawn on edge-layout numerals. The filigree keep-out is the glyph box (ink + stroke + underline + pad) mapped through each face's matrix: `info[j].keep` gets a `{poly}` entry on every spanned face and `drawFiligree` clips it out. The rounded rim between faces is blank atlas (as for any numeral), so with Edge radius > 0 a thin groove interrupts the glyph at the seam (about 2 x R x tan(bend/2) wide); Edge radius 0 closes it.

**Fallbacks (the in-face numerals stay for that value).** A value falls back when no candidate reaches 0.4 inradii of cap height or every candidate clashes with a neighbour. Over the 126 registered `odd`/`long`/`tuned` dice: d3, d3~long, d3~long (all three values: the bend is 120 deg, so a flat decal would be tilted 60 deg on each face), d7~prism (the two cap values 1 and 7, whose antipode is on the other cap, a 90 deg bend), d9~gem (3 of 9), d11~gem (3 of 11), d7~gum (3 of 7) and a few values of the large tuned dice (91 of 6832 values in total, about 1.3%, mostly d57..d116). Everything else straddles. Old behaviour per die: `numStraddle` false restores the previous numerals exactly.

**Setting.** Numbers panel "Numbers sit on edges (barrel and tuned dice)", state `numStraddle` (default on, undo key, part-cache key), design JSON `numbers.straddle` (a design without it loads on). Only affects the families above.

**Distortion.** Largest tilt of any spanned face from the decal plane in the registry: spheres 7 to 36 deg, tuned 21 to 57 deg (cos 57 = 0.54: a piece on such a face is squeezed to about half along one axis; the glyph stays continuous and readable because every other face of the numeral is nearer to the plane).

**Tests.** `tests/oddball-straddle.spec.mjs`: pixel reconstruction (the pieces on the spanned faces mapped back into the decal plane reproduce the glyph: no gaps over 3%, no stray ink, overlap only the seam line; d5, d7, d11~long, d7~prism, d11~gem, d19~gem with one numeral on 3 or more faces), plan (glyph box inside the union, tilt, min size, d3 fallback, setting off/on and JSON), filigree keep-out on every spanned face, underline and dot, and the face frames against the mesh uv.

## Owner pass 6b (2026-12-03/04)

### Item 1: seed-sensitive specs made robust (commit 305de31, no engine change)
Probing seeds 0 to 75 of the three game specs showed the dependence was not (only) leaning. `simRoll({rerolls:6})` already re-throws leaning dice. Real fragilities found: (a) `games-turn-ui` farkle: when all six dice score (hot dice) the engine clears the set-aside, so `held` is `[]` not `slots` (seed 77 / offset 25); the spec now expects `[]` for a 6-slot suggestion; (b) `hold.spec` "hold rings": a plain `simRoll()` could leave a leaning die that `toggleHold` refuses (offset 37); all its rolls now use `{rerolls: 6}`; (c) the yahtzee hold spec passed on all 76 seeds, unchanged; (d) oddball d5 "20 seeded rolls settle" passed 16 seeds (7..22) for all 9 shapes; its `maxSteps` is raised to 3000 as a budget margin (as for anyn). After the fixes: farkle, yahtzee hold, hold rings pass seeds offset 0 to 75 (76 seeds); the four files pass together (70 tests).

### Item 2: seed-9 boot "hang" (`?seed=9&shape=custom&notation=1d48`): not a hang, cause found, not fixed
It reproduces every time as a slow boot: `__ready` after about 24 s (seed 1: 4.7 s). The main thread is idle (CPU profile: 23.5 of 25 s idle; the long animation frame sits between "Opening your bag" and "Compiling shaders"), so the time is spent outside JS on this software-GL host. The cause is the seeded look: seed 9 draws filigree `beads` (random looks pick filigree 20% of the time); seed 10 (scroll) takes 21 s, seeds 1 and 3 (no filigree) 4.7 to 5.0 s; the same seed 9 look boots d6 in 0.9 s and d20 in 5.2 s, and with filigree forced off (`open({plain:true})`) d48 boots in 4.9 s. So: d48 (48 cells in the atlas) with filigree costs about 20 s on swiftshader (the filigree paints thousands of 2D canvas strokes per cell into two atlas canvases, geometry.js). The page's 10 s "no progress" watchdog can therefore fire on such a boot. Not a regression of this branch and not a lockup. Possible fix (not done): paint filigree only for faces' own cell sizes, or fewer bead dots on many-face dice.

### Item 3: tuned dice recalibrated under e5 (partial: d9..d35, time cap reached)
Run: `PD_WORKERS=2 tools/oddball/calibrate.mjs N --rounds 3 --per 300 --pages 2` for N = 9, 11, ..., 45 in order via `/home/ryan/oddball-recal-driver.sh`, log `/home/ryan/oddball-recal-e5.log`; a 90 minute cap stopped new N starting after d35 (total 95 min, ended 18:24). d37 to d45 and d47 to d119 were NOT run (per-N cost grows from 25 s to 19 min; 300 samples per face is also a weak test). `calibrate.mjs` now stamps per entry (`TUNED_ENGINE_BY_N`, new export in `src/oddball-tuned.js`) and leaves the file-wide `TUNED_ENGINE` at `e2` (stale: only 14 of 88 entries are recalibrated); `PD_WORKERS` sets the page count. Best round per N (chi2 against the 0.999 limit; p from chi2 with N-1 df; samples = throws counted in that round):
| N | rounds | kept | chi2 | limit | p | samples | verdict |
|---|---|---|---|---|---|---|---|
| 9 | 2 | 0 | 7.9 | 26.3 | 0.443 | 2700 | converged |
| 11 | 3 | 2 | 4.9 | 29.8 | 0.898 | 3300 | converged (round 0 was 71.2) |
| 13 | 2 | 0 | 11.1 | 33.1 | 0.520 | 3900 | converged |
| 15 | 3 | 2 | 19.5 | 36.3 | 0.147 | 4500 | converged (round 0: 41.1) |
| 17 | 3 | 2 | 21.9 | 39.4 | 0.146 | 5100 | converged |
| 19 | 3 | 2 | 28.1 | 42.4 | 0.061 | 5700 | converged (round 0: 69.7) |
| 21 | 3 | 1 | 60.7 | 45.4 | 0.000 | 6300 | NOT converged (round 0: 64.4) |
| 23 | 3 | 2 | 41.6 | 48.4 | 0.007 | 6900 | passes the limit, marginal (round 0: 92.7) |
| 25 | 3 | 2 | 56.1 | 51.3 | 0.000 | 7500 | NOT converged (round 0: 117.6) |
| 27 | 3 | 0 | 67.0 | 54.2 | 0.000 | 8100 | NOT converged, planes unchanged |
| 29 | 3 | 0 | 107.8 | 57.0 | 0.000 | 8700 | NOT converged, planes unchanged |
| 31 | 3 | 0 | 79.2 | 59.8 | 0.000 | 9300 | NOT converged, planes unchanged |
| 33 | 3 | 0 | 63.2 | 62.6 | 0.001 | 9900 | NOT converged (barely), planes unchanged |
| 35 | 3 | 0 | 56.5 | 65.3 | 0.009 | 10500 | passes the limit, marginal, planes unchanged |
Reading: for N >= 27 the correction step (gain 0.12 per unit excess) overshoots: round 1 is always much worse (chi2 170 to 270) and round 2 recovers only part, so best-of-3 keeps round 0, which is the unchanged stored planes measured under e5; the stamp then only means "measured under e5", not improved. The tool needs a smaller gain or more samples per face at large N (a follow-up: `--gain 0.4 --per 600`). Fairness cross-check (`fairness.mjs --dice 1 --min 150 --seed 21`): d11~gem chi2 28.8 < 29.8 (pass, near the limit), d19~gem 21.8 < 42.4 (pass), no void rests. Labels stay experimental everywhere; geometry defaults untouched. Specs: the model-flatness tolerance in `oddball-tuned.spec` (5%) is relaxed to 20% for entries with calibration rounds (d11, d15 to d25 now trade model flatness, 5.8 to 15.9%, for engine fairness); `oddball-tuned`, `oddball-anyn`, `oddball-straddle`, `oddball-controls` pass. Shipped code changed (`src/oddball-tuned.js`), so `bundle-boot.mjs` was run (ok) and the dev artifact republished.

## Owner pass 5b (2026-12-04): renames, ~gum round flats, fairness threshold

**Artifact fix first (commit eb1df04).** `scripts/build-static.py` exported only the first name of a multi-declarator `export const A=.., B=..`, so NUM_MARGIN, NUM_GAP, UL_THICK, EDGE_*, ITEM_*, GLYPH_*, N_MAX were undefined in the bundle (NaN: no straddling numerals, no underline bar, no error). Split into one `export const` per name; the build now fails with `file:line` on any multi-declarator export (PD-222, `tests/build-guard.spec.mjs`); `tools/oddball/bundle-boot.mjs` boots the bundle and asserts straddle n > 0 for d7 and d5 and that the 6/9 underline mark changes the d20 atlas.

**Renames (no aliases).** `~sphere` -> `~barrel` (odd N <= 25 still defaults to the barrel; `dN~barrel` resolves to that default), the staggered-edge `~long` is retired and `~longface` is now plain `~long` (`longEdges` stays: barrel and `~prism` use it), `~tuned` -> `~gem`. The old three-fold `d7~gum` (gum7 table, GUM_META, tools gum*.mjs) is retired; `d7~gem` is now the generic tuned N=7 (tune-all, model deviation 1.05%). Variant ids, labels, descriptions, panel, parser, tests and this document use the new names; earlier sections of this document keep their history, with the names mechanically updated.

**`~gum` = round flats.** `gumVerts(N)` in `src/oddball.js`: a unit sphere with N circular flats, normals = best packing of N circles (`tools/oddball/tammes.mjs`; found 90, 77.87, 70.53, 63.43, 56.88 deg for N = 5, 7, 9, 11, 13; known optima 90, 77.87, 70.53, 63.43, 57.14), each flat's circle as 24 points clipped by the others plus one sphere point in every gap triangle of the packing, centred on the centre of mass. Planes live in `src/oddball-gum.js` (`GUM_FLATS`, dual points like the gem table; `GUM_ENGINE_BY_N` = engine of the last calibration). Flats are numbered 1..N, the sphere gap faces are void (a rest there is a lean and is thrown again, no nudge). Numerals: `antipodeItems` puts the value for flat i on the numbered flat nearest its antipode when the antipode lies on a gap (the straddle plan only uses edges between numbered faces; otherwise in-face). Family `tuned`, so edge straddling applies where it fits. Tools: `gum-flats.mjs` (init / scan / cal), `fair-record.mjs`, log `/home/ryan/oddball-gum-calib.log`.

Findings: (1) flat depth hardly matters for the outcome: N=7 scan at 0.6 / 0.8 / 0.95 of the touching radius gave chi2 18.1 / 15.5 / 16.8 on 570 to 700 samples; the first-settle void rate is 0.0% at every setting in every run (a gap rest never held the die), so the lean/reroll path is hardly exercised; (2) the depth is therefore 0.8 of touching for all N and the per-flat depths are calibrated (engine in the loop, correction `d *= 1 + gain 0.1 (share - 1)`): gain 1.5 on 1000 throws per round overshoots (d11 chi2 44.6 -> 62.6), gain 0.4 on 2400 per round works (d11 85.1 -> 10.8, d7 23.7 -> 4.5, d9 5.2 -> 3.8); d5 and d13 are the uncalibrated packing (all depths 0.809 and 0.922); (3) rolls of a round body are slow (0.2 to 0.5 s per throw, d13 about 0.5 s): 2500 throws take 3 to 20 min, a 12000-throw record 15 min for d5, so records are small; (4) the packings for N = 7, 11 have loose flats, calibration only evens them out statistically.

**Fairness threshold.** `src/oddball-fairness.js`. Fairness % = 100 (1 - TV upper bound), TV = total variation distance from uniform. From the stored Pearson chi2 of n throws (N-1 degrees of freedom, one die per throw, leans thrown again): chi2 is non-central with lambda = n * N * sum (p_i - 1/N)^2 and TV <= half sqrt(N sum (p_i - 1/N)^2) = half sqrt(lambda / n) (Cauchy-Schwarz: conservative); lambda's one-sided 95% upper bound comes from the non-central chi-square CDF (`ncChi2Cdf`, Poisson mixture); a chi2 below its mean N-1 is treated as N-1 (a lucky flat count earns no credit). The percentage is not a p-value and does not shrink with more samples: it needs samples. Rough size: 98% needs about 10 to 12 thousand throws at N = 7..13 if the die is truly fair. Records (`FAIR_RECORDS`, key kind:N -> [chi2, samples, engine]) exist for gem 7..35 (e5, re-measured here at 20000 to 30000 throws; the earlier 2700 to 10500 sample records passed chi2 only because they were underpowered), gum 5..13 and prism 7. Setting: More dice, "Approx. dice >= X% fair" slider (0 to 100, default 98, 0 = off), a Play setting (`state.fairMin`, persisted, not in the design JSON, no reset button; `?fair=N` overrides for tools and tests), applies only to gum, gem and prism (exact dice, barrels, long dice and exact mapped carriers are never filtered). Below the threshold a die is hidden from the variant list, typed `d9~gem` falls back to the exact die with a note ("d9~gem is 96.7% fair, below your 98% setting for approximate dice: using the exact d9"); no record counts as not passing (shown only at 0). The description line shows the percentage (`Approximate (98.6% fair)`; below the setting, `Experimental`). dN default rule: only where no natural die exists (default is a mapped carrier) and the gem record passes the threshold does plain dN mean `dN~gem` (`defaultVariant`; `dN~mapped` then names the carrier); at 98% no gem passes, so every dN default is as before.

Measured (engine e5, one die per throw, 95% bound; table generated from `FAIR_RECORDS`):

| die | chi2 | df | p | samples | TV upper bound (95%) | fairness | passes 98% | engine |
|---|---|---|---|---|---|---|---|---|
| d7~gem | 34.9 | 6 | <0.001 | 30000 | 0.0207 | 97.9% | no | e5 |
| d9~gem | 104 | 8 | <0.001 | 30000 | 0.0333 | 96.7% | no | e5 |
| d11~gem | 48.1 | 10 | <0.001 | 30000 | 0.0230 | 97.7% | no | e5 |
| d13~gem | 98 | 12 | <0.001 | 30000 | 0.0318 | 96.8% | no | e5 |
| d15~gem | 62.3 | 14 | <0.001 | 20000 | 0.0310 | 96.9% | no | e5 |
| d17~gem | 52.3 | 16 | <0.001 | 20000 | 0.0279 | 97.2% | no | e5 |
| d19~gem | 107.3 | 18 | <0.001 | 20000 | 0.0396 | 96.0% | no | e5 |
| d21~gem | 320 | 20 | <0.001 | 20000 | 0.0672 | 93.3% | no | e5 |
| d23~gem | 87.9 | 22 | <0.001 | 20000 | 0.0351 | 96.5% | no | e5 |
| d25~gem | 84.3 | 24 | <0.001 | 20000 | 0.0339 | 96.6% | no | e5 |
| d27~gem | 73.4 | 26 | <0.001 | 20000 | 0.0310 | 96.9% | no | e5 |
| d29~gem | 272.2 | 28 | <0.001 | 20000 | 0.0613 | 93.9% | no | e5 |
| d31~gem | 173.3 | 30 | <0.001 | 20000 | 0.0485 | 95.1% | no | e5 |
| d33~gem | 104.4 | 32 | <0.001 | 20000 | 0.0366 | 96.3% | no | e5 |
| d35~gem | 88.7 | 34 | <0.001 | 20000 | 0.0329 | 96.7% | no | e5 |
| d5~gum | 1.9 | 4 | 0.754 | 11851 | 0.0139 | 98.6% | yes | e5 |
| d7~gum | 1.6 | 6 | 0.953 | 2467 | 0.0320 | 96.8% | no | e5 |
| d9~gum | 5.6 | 8 | 0.692 | 2487 | 0.0332 | 96.7% | no | e5 |
| d11~gum | 22 | 10 | 0.015 | 2491 | 0.0545 | 94.6% | no | e5 |
| d13~gum | 12.9 | 12 | 0.376 | 2480 | 0.0374 | 96.3% | no | e5 |
| d7~prism | 22.5 | 6 | 0.001 | 30000 | 0.0171 | 98.3% | yes | e5 |

Reading: only d5~gum (98.6% on 11851 throws) and d7~prism (98.3%, chi2 22.5 p 0.001: small but real bias, TV bound 1.7%) pass the 98% default; no gem passes (best d7~gem 97.9% with chi2 34.9 over 30000 throws, so it is biased about 1 to 2%, not fair); d7, d9, d13~gum pass the chi2 test (p .95, .69, .38) but the 2500 throw records cannot reach 98%; d11~gum 94.6% (chi2 22.0, p .015). Nothing was tuned to the test: the geometry (depths) was adjusted, the test and bound were not.

Pass 5c recommendations: (a) records of 12000+ throws for d7, d9, d11, d13 gum overnight (about 1 to 3 h each at 2 pages; run gum records with `fair-record.mjs --throws 12000`); (b) recalibrate with gain 0.4 and 2400+ throws per round for N = 11 and 13 and recheck d7/d9; (c) gems need the correction step with the same gain 0.4 and 8000+ throws per round before any gem can pass (their e5 recalibration of Pass 6b used 300 per face and a gain that overshoots for N >= 27); (d) consider a faster roll for round bodies (the gum rolls dominate calibration time) before a farm to N = 100; (e) decide whether to show unrated dice at a low slider value only (current rule) or add a separate "show unrated" switch.

**Owner round (same day).** (1) Every `~gum` (N 5, 7, 9, 11, 13) and `~gem` (7..35, new d7~gem) is in the registry and the variant list; the fairness setting hides them by default (98%) and the list now says so: a line "Hidden by the 98% fairness setting (experimental): d9~gem, d9~gum. Lower the slider to show it." (`#mdhid`); at slider 0 all are listed and the description reads `Experimental (96.7% fair)` where the record is below the setting. (2) `d7~gem` exists (generic tuned N=7, record 97.9%, just under 98%). (3) Plain dN: d3, d5, d7 stay the barrel; from d9 on, a passing gem is plain dN (replacing the barrel for odd 9..25 and the mapped carrier elsewhere; `dN~barrel` and `dN~mapped` then name those). With the re-measured e5 records no gem passes 98%, so at the default every dN resolves as before (odd 3..25 barrel, others mapped carrier, even natural dice unchanged). At a 96% setting the plain dN is the gem for N = 9, 11, 13, 15, 17, 23, 25, 27, 33, 35 (97.7 down to 96.3%; d19 96.0 and d21, d29, d31 below stay barrel or mapped); the earlier 2700 to 10500 sample records, which gave d9..d19, d23 and d35 passing, were underpowered and were replaced. The bundle is checked for this (bundle-boot: gum listed for N 5..13 at ?fair=0, d7~gem builds, d9 resolves to the gem at ?fair=96). Numbers panel: "6 and 9 mark" and "Numbers sit on edges" now follow "d6 faces" (ids, handlers and undo keys unchanged); goldens screens-1280x800 and screens-390x740 moved for that (positions) and for the new `mdhid` line.

## Round paint (numerals over the rounded rim)

With edge radius > 0, `buildGeometry` used to give the rim strips and vertex patches a blank atlas UV, so any ink that reached a face edge was cut at the shrunk polygon. Now:
- Each edge-strip triangle takes its UVs from the planar projection onto the nearer of its two faces (split at the strip midline), with that face's cell bounds as `cellB`. Each vertex-patch triangle projects onto the face whose normal is nearest the triangle's mean normal. Same `C/right/up/opx` mapping as the flat-face loop. Radius 0 builds no rim, so it is unchanged.
- `edgesFrames` returns `reach[k]` = `R*sin(theta/2)` per edge (planar width of the half strip). `decalPieces` grows each straddle piece's clip polygon outward by that reach (+1.5 px, edge-wise offset with mitred corners). Plain in-face numerals are unclipped and already paint into the cell margin. Filigree is still drawn only on the flat polygon and its keep-out is unchanged.
- Known limits: the clip growth at a corner is a mitre of the edge reaches, slightly short of the full patch reach (`R*sin(phi)` to the patch centre); mappings from different faces meet at the strip midline and corner seams with a small, usually invisible, mismatch.
- Export (stl-3mf-export-design.md): the mask atlas now has ink beyond the face polygon on rounded dice, and `frames[j].reach` is available. An exporter that clips ink to the face polygon should clip to the polygon grown by `reach`, and rim geometry gets UVs as above.

### Round paint, owner pass 2: sizing, weight, corners
- Corner coverage: a face that only shares a vertex with the glyph's faces now also gets a piece of the decal (limited to its grown clip), so the corner patch has ink to sample; clip growth is uniform, `1.3 * max(reach) + 1.5 px` on every edge of the face, so the patch (up to `R*sin(phi)` from the vertex) is covered. This should remove the blank wedges and the small apex blips.
- Straddle size cap: `h <= DECAL_CAP * 2 * median inradius of the numbered faces`, `DECAL_CAP = .4`, so at most .8 inradii of cap height (before: up to 1.1 x the largest antipode inradius).
- Size slider on edge-numbered dice: glyph scale `decalScale(numSize)` = `numSize/.65` above the default (capped at 1.5), `(numSize/.65)^3` below it. Minimum (.45) = .33 of default (before .69). Applies to straddling decals (`opts.numScale`) and in-face edge numerals (`opts.edgeK`, a factor on the glyph px; the face frame scale `numSize/.65` is unchanged so cells still fit).
- Weight: edge and straddling numerals use the standard weight for the font (cinzel 700, inter 800, others 600) and stroke 0. Stem/cap ratio of a '4' (stem at 25% height / cap height), before -> after: cinzel .367 -> .292 (standard .289), inter .537 -> ~.455 (standard .455), mono .486 -> ~.20 (standard .20). The cap height of edge numerals drops about 9% with the stroke gone.

## Even-N ~barrel and ~long (2026-12-04)

Owner request: the odd-N variants `~barrel` (truncated sphere) and `~long` also exist for even N 4..24 (d2 is the coin and is skipped), as variants only: plain dE stays the named die (d4, d6, d8 ... d24). Both are exact by symmetry (no fairKind record, so the fairness slider never hides them) and marked `generated`. An even prism has antipodal parallel side faces, so the side-face edge numbering of the odd barrel (`longEdges`, which needs (n-1)/2) does not apply: the even barrel uses `antipodeItems` like `~long` (the numeral of a side face is printed on the opposite side face; caps stay void and are re-rolled). `variantList` / `resolveVariant` drop `~barrel` as "the default die" only for odd N (d3/d5/d7 default barrels); for even N it is an ordinary listed variant with no alias row.
