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
