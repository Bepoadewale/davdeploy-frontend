# ticket110 — a torn-down plan does not claim a running deployment, and the Overview survives a failed review queue

PR: [#110](https://github.com/Bepoadewale/davdeploy-frontend/pull/110)

## Problem / goal

Signed-in testing of davdeploy.tech on 25 December 2026, after the hosted
deploy, update and teardown certification, found three issues.

1. On revision 3 of `fitness-backend-nova`, torn down and verified, "View all deployment
   stages" still said "Application health: Healthy. DavDeploy called the deployed
   application and every health check passed."
2. "Change requirements" on that revision said "Your current deployment stays as it is
   until the new revision is approved, planned and deployed, which updates it in place."
   Nothing was deployed.
3. The administrator Overview showed only "We could not load workspace overview" when the
   review-queue request failed (it returned 500 until backend PR #786), hiding the rest of
   the workspace.

## Current repo state

`main` at `0a78360` (PR #109).

## Research / references used

Live `/plans/1cee4f32-…` and `/overview`; apply runs `39f5c571` (update, healthy) and
`c7938193` (teardown, verified).

## Work planned for the PR

- `healthStep(deployment, teardown)`: a verified teardown at or after the deployment shows
  "No longer running". A redeployment after an older teardown still shows its health.
- The approved-plan copy in "Change requirements" no longer assumes a deployment exists.
- The Overview treats a failed review queue as unavailable: the count reads "Unavailable",
  the queue panel says it could not be loaded and offers "Try again", and the rest of the
  page still renders. A failed queue is never shown as "The review queue is clear".

## Acceptance criteria

- [x] Teardown after deployment → "No longer running"; redeploy after teardown → "Healthy".
- [x] Revision copy is true with and without a deployment.
- [x] A failing queue keeps the Overview and does not claim an empty queue.
- [x] Verification passes.

## Acceptance status

All criteria met locally; checked on davdeploy.tech after merge.

## Tests / validation performed

See `docs/test/test110.md`.

## Evidence files produced

None committed.

## Boundaries

Display only. No API calls added or changed; no Functions or Workers.

## Follow-up work

None.
