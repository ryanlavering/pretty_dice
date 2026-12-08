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

## 3. What the app needs (not built)

1. A shape in the registry (`src/oddball.js`-style entry): the hull above, `read:'up'` (the face on top is the result, unlike the read-down dice), 4 side faces labelled from the glyph table; point and stem not labelled.
2. A dreidel launch in `startRoll`: upright start, spin and tilt as above, seeded direction; skip the usual tumble throw.
3. Settle check: the dreidel is "settled" when asleep on a side. A pyramid-face rest counts as a lean (none seen in the tuned shape).
4. Hebrew glyph table (PD-249): nun U+05E0, gimel U+05D2, hey U+05D4, shin U+05E9 (the 4-letter spinner); right-to-left is a non-issue for single letters, but the font must cover the Hebrew block (check the atlas font).
5. Game mode UI: pot and per-player gelt, spun letter and effect in the status line; reuse the Pig-style one-die turn flow.
6. Grammar for naming specific sides (PD-251): e.g. a die whose faces are named (`nun gimel hey shin`) rather than numbered.

## 4. Open questions
- Is a ~4-5 s spin acceptable? (Owner dislikes long tails; a higher initial tilt shortens it, or the tail could be fast-forwarded once the spin is below a threshold, but this keeps the fall natural.)
- Should the dreidel walk across the mat or be kept near where it was dropped (stronger damping on translation)?
- Pey variant is out for now (owner). Gelt UI: coins vs numbers.
