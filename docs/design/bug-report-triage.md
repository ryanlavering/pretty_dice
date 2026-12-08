# Bug reports: how they arrive and how we triage them (PD-248)

## Intake
- Menu (utilities drawer) > Report a bug is an `<a target=_blank>` to the GitHub issue form
  `.github/ISSUE_TEMPLATE/bug.yml` (repo ryanlavering/pretty_dice, label `bug`).
- The form asks three things: I did / I saw / I expected. A fourth field, "Filled in for you", is
  prefilled by the link with app version, engine, room (Design/Play), screen size and pointer type,
  and browser. It is visible and editable before submit. No dice, names or email are included.
  Nothing is sent until the user submits on GitHub.
- Update `APP_VERSION` in `src/main.js` (search `PD-248`) at each release.
- Not done: a "copy the report text" fallback for people without a GitHub account.

## Triage routine (documented only; no trigger is scheduled)
Run at the start of a session, or as a scheduled routine if the owner chooses to create one.
Read-only on GitHub: never comment on, label, or close an issue unless the owner asks.

1. Find the last issue already carded: the highest GitHub issue number referenced in
   `backlog/tasks/` (grep for `issue #` or `ryanlavering/pretty_dice/issues/`). Issues #1-#4 are
   already handled.
2. List newer ones:
   `gh issue list -R ryanlavering/pretty_dice --state open --search "sort:created-asc" --json number,title,body,createdAt,labels,author`
   and keep numbers above the last carded one.
3. For each, create a backlog card (as PD-238..241 did): title from "I saw", description quoting the
   three answers and the context block, a link to the issue, labels `bug` and `github`, status To Do.
   Compare the version and room in the context with the current release; note if it is an old version.
4. Do not reproduce in bulk or fix inside the routine. If an issue is unclear, put the question in the
   card notes for the owner; do not ask the reporter.
5. Report to the owner: one line per new issue (number, title, card id).

Routine prompt (for a scheduled agent, if one is created later):

> In ryanlavering/pretty_dice, list open GitHub issues newer than the highest issue number already
> referenced in backlog/tasks. Read only. For each, add a To Do backlog card per
> docs/design/bug-report-triage.md. Do not comment, label or close issues. Summarise what you added.
