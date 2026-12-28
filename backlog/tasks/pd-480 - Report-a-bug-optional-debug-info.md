---
id: PD-480
title: 'Report a bug: optional debug info'
status: Needs Review
assignee: []
created_date: '2026-12-27T22:30:00Z'
labels:
  - feature
milestone: m-4
dependencies: []
ordinal: 495000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Port from tag archive/v5.0-sheet: the Copy debug info option in Report a bug (a43612a) and the debug blob with its anonymizer (3d3a5a9, src/debuginfo.js). Leave out character and tracker state. The recorder and player (src/replay.js) are not part of this.
<!-- SECTION:DESCRIPTION:END -->

2026-12-27, branch v4.6: sheet with Copy and Save as a file (src/debuginfo.js). Ids made from names are replaced too, and looks are left alone, unlike the 5.x version.
