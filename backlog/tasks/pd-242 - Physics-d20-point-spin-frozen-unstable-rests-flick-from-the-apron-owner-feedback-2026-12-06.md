---
id: PD-242
title: >-
  Physics: d20 point-spin, frozen unstable rests, flick from the apron (owner
  feedback 2026-12-06)
status: Review Complete
assignee: []
created_date: '2026-12-07T03:43:00Z'
updated_date: '2026-12-07T07:04:00Z'
labels:
  - physics
  - v4.4
dependencies: []
ordinal: 448000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Owner feedback: d20 lazily spins on a point too long; flicking a die lying in the apron lifted it into the slab overhead. Damped point-spin, early topple for gate-frozen dice, one-way slab for dice that start a throw in the apron. Branch fix-physics-walls, commit 42ef4ad. ENGINE_VERSION not bumped (open question). Pre-existing failure: gravity.spec flick arc.
<!-- SECTION:DESCRIPTION:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Owner 2026-12-07: skirt/inner-wall model approved (thin one-way inner wall, no roof; does not impede rolls, still prevents leaning).
<!-- SECTION:NOTES:END -->
