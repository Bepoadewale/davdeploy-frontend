# ticket108 — administrators confirm or discard a plan whose outcome is uncertain

PR: [#108](https://github.com/Bepoadewale/davdeploy-frontend/pull/108)
Branch: `feat/plan-recovery-actions`

## Problem / goal

A route-by-route comparison of the backend OpenAPI with the frontend left one
customer-facing gap. When a plan request is `RECONCILIATION_REQUIRED`, the
page only said "contact support", although a workspace administrator can
resolve most cases with three tenant-scoped routes:

- `POST /api/v1/generated-plan-runs/{run_id}/reconcile-build`: finds the exact build after a lost start response, input handoff, result read or status check, and never starts a second build.
- `POST .../reconcile-input` with `abandon_attempt`: verifies or discards an ambiguous pre-build input. Nothing has started at that point.
- `POST .../reconcile-generation` with `abandon_attempt: true`: discards an interrupted plan write, which can then be retried.

## Current repo state

`main` after PR #107.

## Research / references used

Backend preconditions by `error_code` in `reconcile_generated_plan_build_attempt`,
`reconcile_generated_plan_input` and `abandon_generated_plan_generation_attempt`
(administrator only).

## Work planned for the PR

- `planRecoveryOf` maps each recoverable error code to its route.
- Administrators get "Check the plan’s status", "Check again" or "Discard this attempt", each explaining what can and cannot change.
- Other members are told an administrator can check it. Unmapped codes still point to support.
- Status copy on the plan page and in history matches.
- The contract check requires the three routes (58 in all).

## Acceptance criteria

- [x] Each recoverable reconciliation state offers its exact route to administrators only.
- [x] Unrecoverable states still point to support.
- [x] `npm run verify` and the browser suite pass.

## Acceptance status

All criteria met with fixture data.

## Tests / validation performed

- `DeploymentActions.test.tsx`: three new tests (build, input discard,
  generation discard plus the non-admin view).
- `npm run verify`: 138 tests, contract (58 operations), build, static checks, 0 vulnerabilities.
- Playwright: 15 passed, 1 skipped.

## Evidence files produced

- `docs/test/test108.md`.

## Boundaries

Static Pages only; the backend authorizes and validates every recovery call.

## Follow-up work

None for the frontend. Routes still left without UI on purpose (operator, system or legacy):
GitHub webhooks, terraform-state, `/healthz`, `/status`, `/metrics`, raw
`/audit-events` (curated `/audit-evidence` is shown), model-generation
prompt metrics, inventory snapshots (no hosted producer), the local
dry-run environment family (`/environments*`, destroy dry run,
desired-state publication updates), legacy `/deployment-plans`
approve/execute, the App Runner image-build pilot, cloud-execution
`reconcile-result` and evidence downloads, and `PUT /billing/subscription`.
