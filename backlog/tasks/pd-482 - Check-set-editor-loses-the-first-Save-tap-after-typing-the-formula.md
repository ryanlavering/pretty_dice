---
id: PD-482
title: 'Check: set editor loses the first Save tap after typing the formula'
status: To Do
assignee: []
created_date: '2026-12-27T22:30:00Z'
labels:
  - bug-suspected
milestone: m-4
dependencies: []
ordinal: 497000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Archived card PD-142.14.5.1.3, fixed on the 5.x branch in 3b40dc2: pressing Save blurred the formula box, whose change handler drew the editor again and swallowed the click. Not checked on main. Write a first-tap test; if it fails, port the fix.
<!-- SECTION:DESCRIPTION:END -->
