# ticket143 — Release 8: paid pilot operations

PR: #143
Branch: `codex/paid-readiness-release-8`

## Problem / goal

Complete frontend Release 8 tasks F13 and FD14 from
[`docs/PAID_CUSTOMER_READINESS.md`](../PAID_CUSTOMER_READINESS.md), paired with backend B14 and
B16 in PR #961. Help a customer report a deployment problem with enough safe context to investigate
and prepare a truthful end-to-end pilot walkthrough.

## Current repo state

- Workspace settings accepted generic support text but a customer had to copy run details manually.
- The repository's local demo is fixture-based and cannot be presented as a live customer workload.
- A previous standalone App Runner pilot exists in older backend evidence, but it does not prove the
  current hosted DavDeploy customer journey.

## Research / references used

- [`docs/PAID_CUSTOMER_READINESS.md`](../PAID_CUSTOMER_READINESS.md) — canonical release and tasks.
- [`docs/PAID_PILOT_WALKTHROUGH.md`](../PAID_PILOT_WALKTHROUGH.md) — operator run sheet and live evidence boundary.
- Backend [support references and pilot outcomes](https://github.com/Bepoadewale/davdeploy/blob/main/docs/architecture/customer-pilot-outcomes.md) — tenant-check contract in PR #961.
- Existing `DeploymentActions`, `SettingsPage` and support-ticket API contracts.

## Work planned for the PR

- Add a contextual support link from a deployment run to the workspace support form.
- Carry only an opaque run type and ID; the backend validates workspace ownership before recording it.
- Publish the customer/agent walkthrough and its required live evidence package without describing
  a fixture or older manual pilot as a current hosted run.

## Acceptance criteria

| Task | Acceptance criterion                                                                                       | Status                                                                     |
| ---- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| F13  | A customer can open support from a deployment run and submit a tenant-verified reference with the request. | Hosted browser and CI acceptance passed.                                    |
| FD14 | The end-to-end guided pilot walkthrough is documented with actual hosted evidence and verified closeout.   | Procedure prepared; current live walkthrough evidence remains outstanding. |

## Acceptance status

The contextual UI passed hosted browser and CI checks in run
[52658741487](https://github.com/Bepoadewale/davdeploy-frontend/actions/runs/52658741487). FD14
remains incomplete until a current hosted customer workload is deployed, health-checked, and torn
down with verified evidence.

## Tests / validation performed

- No local test or browser suite was run; hosted GitHub Actions is required.
- Added a contract test for safe support-reference parsing and routing.

## Evidence files produced

- [`docs/test/test143.md`](../test/test143.md) records hosted UI checks and the live walkthrough gate.

## Boundaries

- The browser treats the reference as untrusted and does not make an authorization decision.
- This PR creates no AWS workload and does not claim a live walkthrough or customer result.
- No run, account, repository, billing or customer identifiers are published in the walkthrough.

## Follow-up work

- Complete FD14 only after the hosted run, health check, cost evidence and verified teardown are recorded.
