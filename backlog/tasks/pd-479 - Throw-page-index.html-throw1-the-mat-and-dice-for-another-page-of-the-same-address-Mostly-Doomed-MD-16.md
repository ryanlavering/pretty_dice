---
id: PD-479
title: >-
  Throw page: index.html?throw=1, the mat and dice for another page of the same
  address (Mostly Doomed MD-16)
status: Needs Review
assignee: []
created_date: '2026-12-25T16:53:00Z'
labels:
  - feature
milestone: m-4
dependencies: []
ordinal: 494000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Owner 2026-12-25: go for the page. Design: mostly_doomed docs/design/dice-mat.md. Only the mat and dice in the person's own look; postMessage protocol (ready, dice, throw, thrown, landed, no), same origin and source checked; saves nothing; leaning dice re-thrown by the app; not framed: a sentence and a link. Code: src/throwpage.js, hooks in src/main.js, head script in index.html. Tests: tests/throwpage.spec.mjs.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Protocol works in a frame; values are the faces shown
- [ ] #2 No localStorage, sessionStorage or IndexedDB writes; an open Pretty Dice tab is not disturbed
- [ ] #3 390x330 frame shows 1-6 dice well and 12 acceptably
- [ ] #4 No change without ?throw=1
<!-- AC:END -->
