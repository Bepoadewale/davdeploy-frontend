# ticket158: show 0-100% progress on every wait

PR: #158
Branch: loading-progress

## Problem / goal

After an authenticator code, and after many other actions, nothing moved on screen until the API answered. A paused database takes up to 26 seconds to wake, so the site looked stopped.

## Current repo state

- A page load shows a small spinner; a region shows grey blocks; most buttons are only disabled.
- While a package builds, the plan page reloads itself every 10 seconds and is replaced by grey blocks each time. The result message of an action disappears with it.

## Research / references used

- Every use of `useAsync`, `busy`, and loading text in `src`.
- WAI-ARIA `progressbar` role.

## Work planned for the PR

- One progress hook and one set of components: a labelled bar, a button that fills when pressed, a select that shows saving.
- Use them for sign-in, page loads, every loading region, the callbacks, the blog, the status page, and every button or select that waits for a request.
- Carry one percentage from the code through to the workspace.
- New plan: real steps drive the bar. Packaging, planning, deploying and teardown count from the job's own start.
- Keep the plan page on screen during its background reloads.

## Acceptance criteria

- Every wait shows a percentage that keeps moving, and only the pressed button fills.
- 100% appears only when the response has arrived.
- No new API request is sent for progress.

## Acceptance status

Met in tests. The live check follows the deploy.

## Tests / validation performed

- `npm run verify`.

## Evidence files produced

- docs/test/test158.md.

## Boundaries

- The API does not report how far a request is, so the percentage is an estimate from elapsed time. Long waits say so or explain the wait.
- Motion stops when the visitor prefers reduced motion; the number still counts.

## Follow-up work

- The same for the command line and MCP server, in the backend repository.
