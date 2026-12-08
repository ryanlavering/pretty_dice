---
id: PD-250
title: Export (STL/3MF) in a Web Worker so the UI does not freeze
status: To Do
assignee: []
created_date: '2026-12-08T06:06:00Z'
labels:
  - v4.1
dependencies: []
ordinal: 456000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Owner artifact comment 2026-12-08: export runs a lot of code and pauses the UI. Move the build to a background worker. Obstacles found: export-solid.js imports three, uses document.createElement('canvas') (rasterising face ink; needs OffscreenCanvas), reads the manifold wasm from a DOM element (#manifold-wasm), and drawFaceInk/atlas code; the single-file offline/artifact builds (scripts/build-static.py) inline modules, so a worker needs a Blob-URL bundle there. Cheaper first step: yield to the event loop between phases and show progress; then the worker.
<!-- SECTION:DESCRIPTION:END -->
