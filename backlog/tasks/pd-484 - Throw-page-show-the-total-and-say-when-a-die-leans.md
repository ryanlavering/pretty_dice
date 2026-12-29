---
id: PD-484
title: 'Throw page: show the total, and say when a die leans or is thrown again'
status: Needs Review
assignee: []
created_date: '2026-12-28T23:00:00Z'
labels:
  - feature
dependencies:
  - PD-479
ordinal: 499000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Owner, 2026-12-28, after trying it in Mostly Doomed on a phone: a leaning die gave no indication for a while, then a reroll (good) with no explanation (bad); when the dice settled the mat went at once, with no way to see the total. Wanted: the total in the roll area, as the full app shows it, and a few seconds of ease-out.

- The mat says when a leaning die is given a moment and when it is thrown again; new message `again` {id, n} so that the page around it can allow more time.
- The result stands large on the mat. The page around it may answer `landed` with `total` {id, total, sub}, by its own rules (bonus, advantage). Without that: one die's face, d20s side by side, other dice added up.
- How long the mat stays afterwards is the other page's: Mostly Doomed's LINGER_MS (0.9 s) and LAND_MS (15 s, which a second throw can pass) in src/table/dicemat.js.
<!-- SECTION:DESCRIPTION:END -->
