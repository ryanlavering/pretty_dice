---
id: PD-23
title: Manufacturer-ready export (STL/STEP + spec sheet)
status: In Progress
assignee: []
created_date: '2026-11-09T21:28:00Z'
updated_date: '2026-12-03T22:37:00Z'
labels:
  - manufacturing
  - v4.3
dependencies: []
priority: medium
ordinal: 23000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Depends on the manufacturing plan: real-world size (mm), watertight mesh with true engraved numbers, material/finish mapping.
<!-- SECTION:DESCRIPTION:END -->

## Status note (2026-12-04)

Slice 1 of the STL export is built on branch oddball-spike (see docs/design/stl-3mf-export-design.md, "Slice 1 status"): one die as a watertight binary STL, numerals and the 6/9 mark cut in as true relief, size in mm, PLA default, flat-face or tip-down orientation, Export button in Save & export. Needs an owner test print. Slice 2: 3MF, paint bodies, filigree relief, panels, spec sheet, whole set.
