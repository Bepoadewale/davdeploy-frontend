# ticket107 — package source, plan again, change a deployed plan, list API credentials

PR: [#107](https://github.com/Bepoadewale/davdeploy-frontend/pull/107)
Branch: `feat/lifecycle-updates-ui`

## Problem / goal

After PRs #102–#106 the plan page could plan, approve, deploy and tear down,
but four things a customer needs were still missing or ended at a backend
refusal:

1. **Packaging.** A deployment plan needs a source package built for that
   exact revision. The UI never offered the build, so "Create deployment
   plan" on a fresh revision would fail.
2. **Deploying again.** After a verified teardown, or once a plan expired,
   the page could only point to a brand-new plan.
3. **Changing a deployed plan.** "Change requirements" was offered only on
   draft or rejected revisions.
4. **Credentials.** Only credentials created in the current browser session
   could be revoked.

Backend support landed in davdeploy PRs #781 (revising approved revisions,
re-plan, plan-wide teardown binding, credential list) and #782 (packaging
the branch head, which revision governs).

## Current repo state

`main` at `f277cca` (PR #106).

## Research / references used

- `POST /api/v1/customer-plan-revisions/{revision_id}/cloud-execution-runs`
  with `serverless_operation: build-artifact` and no commit, then
  `POST /api/v1/cloud-execution-runs/{run_id}/execute` with
  `RUN_SERVERLESS_CERTIFICATION_PHASE`. Admin only.
- `POST /api/v1/generated-plan-runs/{run_id}/replan` (creator or admin),
  allowed only for an expired plan, or a deploy whose deployment was torn
  down and verified gone.
- Revision `governs_deployment` and `plan_revisions`; plan-run `updated_at`;
  `GET /api/v1/api-credentials`.

## Work planned for the PR

- **Package source code** step before the first plan of a revision. It shows
  progress (polling the revision), any failure with "Package again", a
  requested-but-unstarted build with "Start packaging", and the pinned commit
  once ready.
- **Plan again** on an expired plan, and **Plan a new deployment** after a
  verified teardown. Both use the replan route; the page follows the newest
  plan by `updated_at`, because a re-plan keeps its creation time.
- **Change requirements** on the newest approved revision, for its creator.
  The copy says the live deployment stays as it is until the change is
  approved and deployed.
- **Which revision governs.** A replaced approved revision hands over to the
  governing one and shows no actions. A governing revision shows a pending
  change. A draft shows which approved revision governs meanwhile.
- **Settings** lists every API credential (name, scopes, created, revoked)
  with Revoke for active ones. A failed list does not hide the page.
- The contract check requires the four new operations (55 in all).

## Acceptance criteria

- [x] A fresh revision is packaged before it is planned; progress and failures are shown.
- [x] Expired and torn-down plans can be planned again from the page.
- [x] An approved plan can be changed by its creator; the old revision hands over once replaced.
- [x] All API credentials can be listed and revoked.
- [x] `npm run verify` and the browser suite pass.

## Acceptance status

All criteria met with fixture data; the hosted run follows the merge.

## Tests / validation performed

- `DeploymentActions.test.tsx` adds 9 tests: packaging request and
  execution, progress and failure, packaged commit, plan a new deployment,
  following a re-planned request, plan again on expiry, replaced-revision
  hand-over, and pending change with change requirements.
- `workflows.test.tsx`: the credential list, revoked entries, and revoke.
- `ConstraintRevision.test.tsx`: not offered while a revision is submitted.
- `npm run verify`: 135 tests, contract (55 operations), build, static
  checks, 0 vulnerabilities. Playwright: 15 passed, 1 skipped.

## Evidence files produced

- `docs/test/test107.md`.

## Boundaries

- Static Pages only; no new Functions or Workers; no secrets in the bundle.
- The backend authorizes every call; the UI only offers allowed actions.

## Follow-up work

- Hosted certification of an in-place update and a redeploy.
