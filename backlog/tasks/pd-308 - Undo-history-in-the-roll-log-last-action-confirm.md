---
id: PD-308
title: Undo history in the roll log (last action, confirm)
status: Needs Review
assignee: []
created_date: '2026-12-16T19:32:00Z'
updated_date: '2026-12-16T22:25:00Z'
labels:
  - v5.0
milestone: m-4
dependencies: []
ordinal: 594000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Owner request 2026-12-16: every undoable change leaves a roll-log line; the newest can be undone from the log after an Undo this change? confirm, restoring state from before it. Board card JC-36. In memory only: a reload turns every line into 'undo expired'; roll commits and clearing the log leave no line. Code: src/undotoast.js (registry), src/main.js (setUndoLog, renderLog note branch). Tests: tests/log-undo.spec.mjs. Follow-up if wanted: saved snapshots for undo across reloads or any earlier line.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Each Undo toast change adds a log line
- [ ] #2 Newest line undoes with a confirm; Keep cancels
- [ ] #3 Toast and log agree; older and post-reload lines say undo expired
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Owner answered JC-36 with change (2026-12-16): the label 'undo expired' is removed (no Undo link says it) in this card; the diff-based undo stack is split to a new v5.1 card.
<!-- SECTION:NOTES:END -->

2026-12-23, closed by automated review (owner: keep reviews for decisions and look and feel): log-undo; owner answered JC-36.

2026-12-27: To port to main for 4.6, smaller than on the 5.x branch: main has no undo toast (src/undotoast.js is not there), and most undoable changes were on the sheet. On main it means undo for clearing the roll log, and for clearing or removing tracker rows. Source: commit 5651924 (tag archive/v5.0-sheet).

2026-12-27, branch v4.6: same bar for clearing the tracker and removing a row. No log line per change: nothing else on main is undone this way.
