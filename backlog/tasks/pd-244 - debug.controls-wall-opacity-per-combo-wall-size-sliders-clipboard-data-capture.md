---
id: PD-244
title: >-
  debug.controls: wall opacity, per-combo wall size sliders, clipboard data
  capture
status: Needs Review
assignee: []
created_date: '2026-12-07T03:59:00Z'
updated_date: '2026-12-08T05:52:00Z'
labels:
  - feedback
  - walls
  - debug
dependencies: []
ordinal: 450000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Owner feedback: debug controls with wall opacity (default 0%, invisible) so the virtual walls can be seen; sliders to tune wall size for various dice combos and situations; a copy-to-clipboard capture link so results can be fed back. Builds on the apron/slab walls (WALLS_DEFAULT, APRON_DEFAULT, WALLH_DEFAULT, one-way slab WALL_GROUP).
<!-- SECTION:DESCRIPTION:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Branch pd244-debug-controls. Debug panel opens with ?debug (bottom-left): wall opacity (default 0), paint tray + skirt on the mat (default off), skirt width and lip height sliders stored per combo (rollKey) in localStorage prettydice.debug.v1 and applied at the next roll (only with ?debug; defaults and ENGINE_VERSION unchanged), Copy capture (JSON: engine, url, combo, tray halfX/halfZ, wall apron/h, override, dice positions) to clipboard. Overlays use the same halfX/halfZ/wl as the physics and are redrawn each roll. Spec: tests/debug-controls.spec.mjs.
<!-- SECTION:NOTES:END -->
