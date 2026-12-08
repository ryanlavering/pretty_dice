---
id: PD-248
title: >-
  Report a bug: menu link to a three-question GitHub issue form, and a routine
  to triage new issues
status: Needs Review
assignee: []
created_date: '2026-12-07T07:41:00Z'
updated_date: '2026-12-08T05:52:00Z'
labels:
  - feedback
  - github
  - v4.4
dependencies: []
priority: medium
ordinal: 454000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
Owner request 2026-12-07. Users get a link in the menu that files a bug as simply as possible, as three plain questions: 'I did ...', 'I saw ...', 'I expected ...'. It goes to GitHub issues (ryanlavering/pretty_dice), and we track new ones.

Sketch (to confirm when taken up):
- Menu item 'Report a bug' (utilities drawer, next to Help) opens the new-issue page in a new tab. A GitHub issue form (.github/ISSUE_TEMPLATE/bug.yml, labels: bug) holds the three fields. The link prefills the version and basic context (app version/tag, room, screen size) via URL parameters, and nothing is sent anywhere until the user submits on GitHub. The app artifact viewer cannot open other sites except by a plain link, so it must be an <a href> (target=_blank).
- Needs a GitHub account; consider a fallback 'copy the report text' for people without one.
- Privacy: prefill only version, notation/formula and device class; no bag contents, names or email; show what is prefilled.
- Tracking: a periodic check (gh issue list) for issues newer than the last card; each new issue becomes a card (as PD-238..241 did); we do not comment on or close issues unless the owner asks. Could be a scheduled routine or a start-of-session check. Decide which.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [ ] #1 Menu has a Report a bug link that opens the issue form
- [ ] #2 The form asks only: I did / I saw / I expected
- [ ] #3 Version and device context are prefilled and visible before submit
- [ ] #4 A documented way to find new issues and turn them into cards
<!-- AC:END -->

## Implementation Notes

<!-- SECTION:NOTES:BEGIN -->
Branch worktree-agent-a9a806da3ad163744 (from main). Menu link #bugbtn (anchor, target=_blank) in the utilities drawer before Hints; issue form .github/ISSUE_TEMPLATE/bug.yml (did/saw/expected plus a prefilled, editable context field); config.yml disables blank issues. Context (version, engine, room, screen, pointer, browser) is built into the href on hover/focus/touch/click. Triage routine documented in docs/design/bug-report-triage.md (no trigger scheduled). Spec: tests/report-bug.spec.mjs. Open: copy-report-text fallback not built; APP_VERSION in src/main.js must be bumped at release; blank_issues_enabled false is a choice for the owner to confirm.
<!-- SECTION:NOTES:END -->
