---
id: PD-290
title: 'Log pane: roll-log Clear has no Undo and sits beside the tracker Clear'
status: Needs Review
assignee: []
created_date: '2026-12-14T00:30:00Z'
labels:
  - characters
  - audit
milestone: m-4
dependencies: []
ordinal: 577000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Audit 2 (dm-clear): two Clear controls on the Log pane. Tracker Clear now has Undo; roll-log Clear wipes the log with no way back. Add Undo (or a confirm) and separate the two visually.
<!-- SECTION:DESCRIPTION:END -->

2026-12-23, closed by automated review (owner: keep reviews for decisions and look and feel): audit-fixes.

2026-12-27: To port to main for 4.6 with PD-308: on main the roll log Clear (src/main.js, renderLog) wipes the log at once.

2026-12-27, branch v4.6: Clear on the roll log shows Undo for 12 s; rolls made since stay (src/undobar.js, tests/log-undo).
