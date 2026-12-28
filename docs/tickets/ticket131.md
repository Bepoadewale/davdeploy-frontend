# ticket131: show why a deploy failed and what to change

PR: #131
Branch: show-failure-guidance

## Problem / goal

A failed deploy showed "Deployment needs attention" and "The deployment outcome needs confirmation. Do not start another one until it is resolved.", even when the run knew the cause. Backend #934 records why a container service never became healthy (the health-check path, port and HTTP status) as `failure_guidance`. Earlier guidance covers account quotas, setup and permissions.

## Current repo state

- `describeApplyRun` ignored `failure_guidance`.

## Research / references used

- Backend `apply_failure_view` (#934).

## Work planned for the PR

- `failure_guidance` on the apply run contract.
- A failed or unresolved deploy with guidance shows the guidance; without it, the cautious wording stays.

## Acceptance criteria

- A run with guidance shows what went wrong and what to change.

## Acceptance status

Met.

## Tests / validation performed

- `npm run verify`: passed (199 tests).

## Evidence files produced

- `src/pages/novaLifecycle.test.ts`

## Boundaries

- A failed packaging run already shows its `failure_reason`; backend #935 makes that reason specific.

## Follow-up work

- None.
