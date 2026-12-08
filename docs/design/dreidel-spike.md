# Dreidel spike (PD-249): roll mechanics and the traditional game

Status: spike, 2026-12-08, branch `spike-dreidel`. Nothing here is wired into the app UI. Owner inputs: keep shin (no pey variant for now), a grammar for naming specific sides will probably be needed (PD-251), a dreidel roll starts upright with a lot of spin as we "toss".

## 1. The traditional game (engine: `games/dreidel.js`, tests: `tests/games-dreidel.spec.mjs`)

One four-sided spinner and a shared pot of gelt. Faces by value: **1 nun** (nothing), **2 gimel** (take the whole pot), **3 hey** (take half), **4 shin** (put one in).

- Every player starts with N gelt (default 10) and antes 1 into the pot.
- Players take turns spinning. When the pot is down to 0 or 1 after a spin, everyone antes again.
- A player who cannot ante (or must pay with shin and has nothing) is out. The last player standing wins; with a spin limit the one with the most gelt wins.
- Options: starting gelt (4..30), ante (1..3), hey with an odd pot (take the bigger half, the traditional rule, or the smaller), spin limit (0 = play on).
- Pure model like the other games: the engine never spins; the app spins and reports 1..4 (`rollSpec` = one die, 4 sides). It is registered in `games/core.js` but not in the app's `KEPT_GAMES`, so no UI shows it yet. A 50-game seeded run checks that gelt (players + pot) is conserved and every game ends.
- Not built: UI (pot display, gelt per player, the spun letter and what it did as the status line), bots (any seat can just spin: `suggest` is empty), sound/animation, and the variant where the pot is split on gimel for odd pots.

## 2. Roll mechanics (spike: `tools/dreidel-spike/sim.mjs`, `fairness.mjs`, headless cannon-es, 1/60 s steps, gravity 34 u/s2 like the app)

A dreidel is a top: it must be thrown standing, spinning, and fall over on its own. Shape, spin and damping were swept in a headless sim.

**Geometry that works** (units: die radius ~1): square block half-width a=0.45, height h=1.0, pyramid point below p=0.8 with a 0.01 flat tip, a thin 8-sided stem above (0.09 radius, 0.5 long). The origin must be the centre of mass of block + point + stem (moved with `shapeOffsets`, as the temporary-offset code does), not the base plane.
- With the first guess (a=.6, h=.8, p=.5) the dreidel mostly came to rest on a **pyramid face** (a stable equilibrium: it is stable when p x yc <= a squared, with yc the centre-of-mass height above the block base), never on a side. Only a narrower, taller block with a longer point makes the pyramid faces unstable. 6/40 landed on a side with the first guess; 39/40 at a=.5,h=.9,p=.7 and 40/40 at a=.45,h=1,p=.8.
- A 0.04 flat tip kills the spin in under 1 s (four contact points scrub it); 0.01 gives 5-20 s of spin.

**Launch ("toss")**: place it upright over the mat (about 0.4 above its point), spin about the vertical axis at omega = 70 rad/s (random sign), tilt the axis by 0.15 rad in a seeded random direction, drop it. Light angular damping 0.1.

**Results** (600 seeded throws each, headless):

| variant | lands on a side | time to rest (median / p90 / max) | faces (4) | chi-square, 3 df (5% limit 7.8) |
|---|---|---|---|---|
| single hull (block + point), stem only in the centre of mass | 600/600 | 4.3 / 4.5 / 5.1 s | 150/168/137/145 | 3.5 |
| plus a stem collider | 600/600 | 4.7 / 5.0 / 5.8 s | 147/158/164/131 | 4.2 |

So the single convex hull with a shifted centre of mass is enough (the app's dice are single convex bodies). Smaller experiments (200 throws): a perfectly upright start (tilt 0) lands on only two faces (solver symmetry), so the tilt direction must be random per throw; omega 40 is biased (chi-square 18) and ends sooner (4.3 s), omega 110 takes 12.7 s (median), tilt 0.04 takes 6.5 s. Angular damping 0.2 to 0.3 trims time to about 6 s but starts to bias.

**Caveats**: cannon computes inertia from the bounding box, not the true shape, so the gyroscopic behaviour is approximate; the headless sim has no walls, no other dice, no tray bounds (a spinning dreidel travels: tip friction makes it walk); the 1/60 s step was fair, 1/120 s also (chi-square 2.5).

**Owner decisions (2026-12-08)**: a 4-5 s spin is right for a typical throw; it should vary, sometimes up to about 8 s for a really good spin, sometimes a quick spin that fizzles at about 1 s or less. The dreidel may walk across the mat.

**Spin variety** (`tools/dreidel-spike/variety.mjs`, 400 seeded throws, omega drawn log-normal around 62 rad/s clamped 6-105, tilt 0.04-0.44 skewed small): all 400 land on a side; time to rest p5 2.2 s, p25 2.7 s, median 4.5 s, p75 5.0 s, p95 7.1 s, max 12.5 s (3 under 2 s, 160 in 2-4 s, 200 in 4-6 s, 24 in 6-8 s, 13 over 8 s); faces 103/80/100/117 (chi-square 7.0, just under the 7.8 limit; a perfectly even run of this size should be below about 4). Knobs: **tilt** decides the quick fizzle (a big wobble falls in 1-3 s); **omega** decides the long tail (110+ rad/s runs 12 s or more, so cap it near 100 and let the flick strength choose omega within 6-105). Too few fizzles (1% under 2 s) and a few too-long spins (3% over 8 s) in this draw: widen the low end of omega and cap the long end before shipping. A first draw with a narrower spread (omega 70 x exp(0.45 N), tilt 0.05-0.30) gave p5 2.6 s, median 4.6 s, p95 6.4 s, max 10.3 s with no fizzles.

**Walking**: with the 0.01 tip the dreidel travels a median 1.4 units from where it was dropped (p90 1.8, max 2.4), about one to two die widths, so the walk is natural and fits inside the tray; stronger translation damping would be needed only if it must stay put.

## 3. What the app needs (not built)

1. A shape in the registry (`src/oddball.js`-style entry): the hull above, `read:'up'` (the face on top is the result, unlike the read-down dice), 4 side faces labelled from the glyph table; point and stem not labelled.
2. A dreidel launch in `startRoll`: upright start, spin and tilt as above, seeded direction; skip the usual tumble throw.
3. Settle check: the dreidel is "settled" when asleep on a side. A pyramid-face rest counts as a lean (none seen in the tuned shape).
4. Hebrew glyph table (PD-249): nun U+05E0, gimel U+05D2, hey U+05D4, shin U+05E9 (the 4-letter spinner); right-to-left is a non-issue for single letters, but the font must cover the Hebrew block (check the atlas font).
5. Game mode UI: pot and per-player gelt, spun letter and effect in the status line; reuse the Pig-style one-die turn flow.
6. Grammar for naming specific sides (PD-251): e.g. a die whose faces are named (`nun gimel hey shin`) rather than numbered.

## 4. Open questions
- Answered: 4-5 s typical, 1-8 s range, walking is fine (see section 2). Still to tune: widen the fizzle end and cap the long end; map flick strength to omega.
- Pey variant is out for now (owner). Gelt UI: coins vs numbers.

## 5. In-app prototype (branch `spike-dreidel`, 2026-12-08)

- Shape `d4~dreidel` (alias `?shape=dreidel`, notation `1d4~dreidel`): block + point as one hull on the z axis, origin at the centre of mass including the stem mass; the stem is a non-colliding mesh. Side faces carry nun, gimel, hey, shin by azimuth (value 1..4), point and top are void; read mode 'up'. Hebrew letters use a 1.3 KB subset of DejaVu Sans Bold (`vendor/fonts/PDHebrew-nun-gimel-hey-shin.ttf`, inlined in `src/app.css` as `PDHebrew`, first in every atlas font stack).
- Launch (`startRoll`, `d.dreidel` branch): upright 0.4 above the mat, omega about the vertical (log-normal, or from the flick strength), seeded tilt and direction, angular damping 0.1. While the axis is within about 60 degrees of vertical it gets no late damping, no point-spin damping and no sleep; the settle cap is `DRD.maxT` (20 s); a rest on a void face is a lean.
- Knobs: `?debug` panel, "Dreidel" block, saved in `prettydice.debug.v1` under `dreidel`. Defaults differ from the spike: the app's hull has a real flat tip face that scrubs spin much more than the spike's sim, so tip .002 and omega median 82 (sigma .45, clamp 6..120) give the targets. Measure with `tools/dreidel-spike/app-measure.sh`.
- Game: Dreidel in the Games menu (`KEPT_GAMES`), `renderDreidel` (pot, gelt per player, out marked, letter and effect in the status line), Spin button.

## 6. Owner review round 1 (2026-12-08): spin curve, toss, fonts, round bottom

Owner: the spin "feels forced": it seems to accelerate into the spin, run steady, then stop suddenly; average spin 25% too long; wants a vertical toss and an oblique landing (up to 15 degrees); all fonts looked the same; try a round-bottom model.

Findings (measured with the in-app seeded rolls, `tools/dreidel-spike/app-measure.sh` style):
- cannon integrates angular *velocity*, not angular momentum, so a spinning body had no gyroscopic behaviour at all: the old spin sat at ~80 rad/s decaying only by 8%/s and the die fell by a numerical wobble, and the contact then killed 50 rad/s in about 0.3 s (the sudden stop). That was a fudge. The old launch also gave the spin about the *world* vertical, not the die's own axis, so a tilted die nutated from frame one.
- "Accelerates into the spin" is mostly aliasing: at 80 rad/s the block turns 78 degrees per frame and its square symmetry repeats every 90, so the eye sees a slow backward turn that seems to speed up as the real spin decays. Keep the spin under ~55 rad/s for a clean picture.

Changes:
- `dreidelStep` (src/main.js): each step the transverse body-frame angular velocity is rotated about the spin axis by the torque-free Euler rate `(Is-It)/It * wz * dt` (exact for a symmetric top), so a fast spin holds the axis up and a slowing one wobbles, tilts and falls on its own. Moments of inertia are computed from the solid (`dreidelInertia`, slice integration) and replace cannon's bounding-box inertia.
- Tip torsion: while the point touches the mat the spin about the axis loses `fric` rad/s^2 (constant, as a contact patch gives); `damp` is the small viscous part. Nothing else touches the spin: no timer, no scripted stop.
- Rim weight (`flywheel`, default 4): the gyroscopic stability limit of the true hull is ~140 rad/s in sim units (far above the 55 rad/s the picture can show), so the moments of inertia are scaled x4, equivalent to a dreidel with its mass out at the rim (a metal-rimmed top). Scaled this way it holds above ~40 rad/s, slows visibly and falls at ~15 rad/s. It is a tunable, not a hidden constant (debug panel).
- Toss: the die starts 0.8 above the mat moving up at `tossVy` (10, +-20%), spinning about its own axis, with the axis up to `tiltMax` .26 rad (15 degrees) off vertical; it lands on its point, bounces and goes on. 10% of spins are weak (`fizzle`: omega x0.3).
- Spin distribution retuned: omega median 46, sigma .6, clamp 8..130. 120 seeded rolls: median to rest 3.5 s (was 4.8, -27%), p10 2.6 s, p90 6.3 s, max 8.5 s; fall begins median 1.8 s at ~13 rad/s; 0 leans; faces 27/27/35/31. The toss flight (~0.6 s) and the skitter after the fall (~1.5 s) put a floor under the time, so a true 1 s fizzle needs a shorter toss (lower `tossVy`).
- Rare: a fast spin can flip and end inverted on the block's top face (a tippe-top flip); it is flagged as a lean like any cocked die (about 1 in 30).
- Fonts: the letters follow the die font. Cinzel, Metamorphous and Uncial use "fancy" (Suez One, SIL OFL, 2.2 KB subset, `vendor/fonts/PDHebrewFancy-*.ttf`); Inter, Georgia and Courier use "plain" (DejaVu Sans Bold subset). Two faces only, because we embed just four letters.
- Round bottom: `?shape=dreidelround` / `d4~dreidelround`: the block on a spherical bottom (radius 1.2 a, sphere centre below the centre of mass, so it is a tippe-top style spinner that tips when it slows). Experimental, but it settles (end median ~3 s) and its faces are fair (see the correction in section 7).

## 7. Owner review round 3 (2026-12-08): round bottom, tip, solid stem

- Round bottom is now a hemisphere (`ro` 1.02 a, centre of the sphere just below the block base, the centre of mass well above it) so it is tippier; shaded smooth. Experimental.
- Tip: edge rounding for dreidels is x0.5 (x0.25 was too sharp, x1 made a stub), so the point has a small rounding.
- The stem is solid: a `Box` shape on the same body (offset along the long axis; the temporary centre-of-mass offset moves both shapes). Before, a dreidel could end inverted on the block top with the spindle through the mat; now it cannot (it rests on the stem end at best, which is a lean and topples). 150 seeded spins: 0 leans, faces 35/35/41/39, median 3.6 s.

### Correction: the "unfair round bottom" was a measurement artifact
`pd.reseed(n)` also resets `rollOrderNo`, and the engine draws a per-roll permutation of the collider's vertex and face order from it (src/contact-order.js, `permuteCollider`, to cancel solver ordering bias). My sweeps called `reseed` before every roll, so every roll used the *same* permutation, and a fixed contact order on an 89-vertex hull biases which side it tips onto (hey ~45%). With `?co=sym` (no permutation) or with one `reseed` and then consecutive rolls, the faces are fair. 500 rolls each, one seed: round 127/137/109/124 (leans 8), pointed 117/116/141/126 (leans 2). Live play is unaffected (the order is random or advances every roll); only harnesses that reseed per roll see the bias. Use one `reseed` per batch when measuring faces.

## 8. Owner review round 4: round bottom kept no spin; thicker edges vs the tip

- Round bottom lost its spin on landing because the dome was a faceted hull: a hard landing pushes several ring vertices through the mat at once, and each contact scrubs spin at its own radius. The dome is now a true `Sphere` collider (radius .96 of the block half-width so it never sticks out of a side face) under a block-only hull, plus the solid stem box: one contact point, so the spin survives the landing and decays by tip friction (`fric` x `roundFric` 2.5) and then the die tips. Measured 200 rolls: median to rest 4.1 s, fall begins median 2.6 s with the spin run down to ~2 rad/s (it tips as it slows, which is the point), faces 52/45/49/51, about 3.5% lean. The shaded dome is still the faceted display hull.
- Thicker edges: the tip bug was the drawn point itself: with a rounded edge wider than the 0.004 flat tip face the strips and vertex patches collapse into a blob. The drawn dreidel now uses a blunter point (`DREIDEL_DISPLAY_TIP` .06, same hull topology) while the collider keeps its .002 tip, so edge rounding can be full (x1, `bevel` in the debug panel; x1.25 also clean) and the point has a natural small rounding.
