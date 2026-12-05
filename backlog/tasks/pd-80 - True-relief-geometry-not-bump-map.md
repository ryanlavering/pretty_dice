---
id: PD-80
title: True relief geometry (not bump map)
status: In Progress
assignee: []
created_date: '2026-11-10T16:20:00Z'
updated_date: '2026-12-03T22:37:00Z'
labels:
  - feature
  - visual
  - v4.3
dependencies: []
priority: low
ordinal: 80000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Real geometric relief for numbers/detail rather than bump mapping. Relates to pd-55.
<!-- SECTION:DESCRIPTION:END -->

## Status note (2026-12-04)

Slice 1 of the STL export is built on branch oddball-spike (see docs/design/stl-3mf-export-design.md, "Slice 1 status"): one die as a watertight binary STL, numerals and the 6/9 mark cut in as true relief, size in mm, PLA default, flat-face or tip-down orientation, Export button in Save & export. Needs an owner test print. Slice 2: 3MF, paint bodies, filigree relief, panels, spec sheet, whole set.

## Notes 2026-12-04 (export slice 2)
3MF writer, Orca/Bambu hints, whole-set row export and numerals-as-separate-body shipped on branch oddball-spike (see docs/design/stl-3mf-export-design.md, Slice 2 status). Not done: filigree relief/paint bodies, spec sheet, Bambu part grouping.
