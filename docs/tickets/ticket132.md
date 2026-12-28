# ticket132: wait for the permission check job

PR: #132
Branch: permission-check-job

## Problem / goal

Backend #938 runs the permission check as a worker job. `POST …/permission-preflight` returns `QUEUED` or `RUNNING`, and `GET` on the same path returns the result. The plan page took the POST's answer as the result.

## Current repo state

- `PlanReview` posted the check and reloaded the plan.

## Research / references used

- Backend #938; `lifecycle_client.preflight` (the CLI and MCP poll every 3 seconds, up to 10 minutes).

## Work planned for the PR

- `checkPermissions` starts the check and polls until it is no longer `QUEUED` or `RUNNING`. With an older backend, the first answer is already final.
- A check that is still running reads "Checking your deploy role against this plan…".

## Acceptance criteria

- The page shows the check's result, not its queued state.

## Acceptance status

Met in tests.

## Tests / validation performed

- `npm run verify`: passed (201 tests).

## Evidence files produced

- `src/pages/permissionCheck.test.ts`

## Boundaries

- None.

## Follow-up work

- None.
