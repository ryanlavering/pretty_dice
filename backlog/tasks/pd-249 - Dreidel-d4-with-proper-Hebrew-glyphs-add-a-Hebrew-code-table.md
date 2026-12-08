---
id: PD-249
title: Dreidel d4 with proper Hebrew glyphs (add a Hebrew code table)
status: Done
assignee: []
created_date: '2026-12-08T03:03:00Z'
updated_date: '2026-12-08T22:56:00Z'
labels:
  - glyphs
  - dice
  - v4.4
dependencies: []
priority: medium
ordinal: 455000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A dreidel is a four-sided spinner (nun, gimel, hey, shin; in Israel, pey instead of shin). We need a d4-style dreidel die whose faces carry the proper Hebrew letters as real glyphs, not look-alike text. Add a Hebrew code table (letters with Unicode code points, names and values, plus the usual game meaning of each side) alongside the existing glyph data, so the faces, the result line and any pool/story text use it. Open: spinner vs tetrahedron d4 shape, the Israeli pey variant, right-to-left rendering in labels, and a font that has the Hebrew block.
<!-- SECTION:DESCRIPTION:END -->


## Owner decisions (2026-12-07)
- Keep shin; no pey variant for now.
- Will probably need a grammar for naming specific sides.
- Rolling: a dreidel roll adds a lot of spin from an up-down (upright) start as we "toss" it, so it needs its own launch: a strong spin about its long axis, started standing, rather than the usual tumble throw.
