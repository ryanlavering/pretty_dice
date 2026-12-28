---
id: PD-481
title: 'Check: can one throw be logged twice when a leaning die settles?'
status: Needs Review
assignee: []
created_date: '2026-12-27T22:30:00Z'
labels:
  - bug-suspected
milestone: m-4
dependencies: []
ordinal: 496000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Found on the 5.x branch and fixed there in 93ec2bc (tag archive/v5.1-table): reading the same dice again after a lean settled logged the roll a second time. Not reproduced on main. Write a test; if main does it, port the throwNo / loggedThrow part. The Undo half of that commit does not apply: main has no roll undo.
<!-- SECTION:DESCRIPTION:END -->

2026-12-27, branch v4.6: main did it: refreshLeans reads the dice again. Guard in logRoll, tests/one-throw-one-line.
