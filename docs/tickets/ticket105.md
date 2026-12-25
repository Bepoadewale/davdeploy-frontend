# ticket105 — revise a draft or rejected plan's requirements into a new revision

PR: [#105](https://github.com/Bepoadewale/davdeploy-frontend/pull/105)
Branch: `feat/revise-plan-constraints`

## Problem / goal

The backend's `POST /api/v1/customer-plans/{plan_id}/constraint-revisions`
lets a plan's creator change its requirements (budget, availability, data
classification, public access and more), producing a new draft revision. The
client has no way to call it: a rejected plan can only be copied unchanged.

## Current repo state

`main` at `d14c601` (PR #104). The plan page offers "Create revised draft"
for a rejected plan, which resubmits the same content.

## Research / references used

- Backend `revise_infrastructure_plan_constraints`: creator only; the latest
  revision must be `DRAFT` or `REJECTED`; constraints update
  `application_analysis.workload_spec` and `user_constraints`.
- `InfrastructurePlanConstraintUpdateRequest` field rules
  (`monthly_budget_usd` ≥ 1, `availability_target` 99.9%/99.99%,
  `data_classification` public/internal/restricted, `public_access`).

## Work planned for the PR

- A "Change requirements" form on draft and rejected revisions, for the plan
  creator, prefilled from the revision; saving opens the new draft revision.
- The contract check now requires every operation the client added in
  #103–#105.

## Acceptance criteria

- [x] The plan creator can change budget, availability, data classification and public access on a draft or rejected revision.
- [x] Saving sends only those constraints and opens the new revision.
- [x] The form is not offered on approved revisions or to other members.
- [x] The contract check requires the operations used (51 in all).
- [x] `npm run verify` and browser acceptance pass.

## Acceptance status

All criteria met.

## Tests / validation performed

- `src/pages/ConstraintRevision.test.tsx`: request body and navigation;
  visibility by state and creator.
- `npm run verify`: 24 files, 127 tests, contract (51 operations), build and
  static checks, 0 production vulnerabilities. `npm run test:browser`: 15
  passed, 1 project-guarded skip.

## Evidence files produced

- `docs/test/test105.md`.

## Boundaries

- The backend allows a new revision only from a draft or rejected plan, so a
  deployed (approved) revision cannot be changed here. Changing a live
  deployment needs backend support first.

## Follow-up work

- Backend: revise an approved, deployed plan into a new revision that plans
  an in-place update against the same Terraform state.
