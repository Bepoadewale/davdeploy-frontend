# ticket114 — offer a fresh plan after a saved plan's apply failed

PR: [#114](https://github.com/Bepoadewale/davdeploy-frontend/pull/114)

## Problem / goal

When a deploy's or teardown's apply build failed, the plan page said "DavDeploy cannot safely take another step on its own here" and sent the customer to support. The backend can now plan again from the account's current state (davdeploy#836, reason `APPLY_FAILED`).

## Current repo state

`FinishedOperation` offers re-plan only after a verified teardown.

## Research / references used

- davdeploy#836 `_replan_reason`: `APPLY_FAILED` is returned when the plan's own, newest apply ended `RECONCILIATION_REQUIRED` or `FAILED` with `APPLY_BUILD_FAILED`.
- Hosted run 33450d89 needed this after apply 67e2dd64 failed.

## Work planned for the PR

Show a "Plan again" action for that failure when the latest ready plan is the one the apply ran. The text says resources may already exist, and that the fresh plan needs its own review and approval.

## Acceptance criteria

- A failed apply of the latest plan offers "Plan again", which posts `/replan`.
- Other unconfirmed outcomes still go to support.

## Acceptance status

Met.

## Tests / validation performed

`npm run verify`: 156 tests passed, and the remaining checks passed.

## Evidence files produced

None.

## Boundaries

Static UI only; no secrets. The backend decides whether re-planning is allowed.

## Follow-up work

None.
