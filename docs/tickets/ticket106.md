# ticket106 — after a verified teardown, point to a new plan rather than an impossible revision

PR: [#106](https://github.com/Bepoadewale/davdeploy-frontend/pull/106)
Branch: `fix/redeploy-guidance`

## Problem / goal

PR #103 told a customer whose deployment was torn down, or whose approval
expired, to "create a new plan revision". The backend creates a new revision
only from a draft or rejected plan (`revise_infrastructure_plan` and
`revise_infrastructure_plan_constraints`), and a new plan request for the
same approved revision returns the earlier request. That advice led nowhere.

## Current repo state

`main` at `3a7f0a3` (PR #105).

## Research / references used

- Backend revision rules (draft or rejected only) and plan-request
  idempotency by request document.
- Artifact expiry: `expires_at` 30 days after the plan is created.

## Work planned for the PR

- After `DESTROYED_VERIFIED`: "To deploy again, start a new plan", linking to `/plans/new`.
- Expired approvals and plans whose state or workspace is unusable: "Start a new plan".
- Expiry wording says plans expire 30 days after they are created.

## Acceptance criteria

- [x] No guidance points to an action the backend refuses.
- [x] The teardown-complete state links to a new plan.
- [x] `npm run verify` passes.

## Acceptance status

All criteria met.

## Tests / validation performed

- `DeploymentActions.test.tsx` asserts the new-plan link after a verified teardown.
- `npm run verify`: 24 files, 127 tests, contract (51 operations), build and
  static checks, 0 production vulnerabilities.

## Evidence files produced

- `docs/test/test106.md`.

## Boundaries

Copy and one link only. No API or authorization change.

## Follow-up work

- Backend: allow a deployed revision to be redeployed or changed in place
  (an approved-plan revision that plans against the same Terraform state).
