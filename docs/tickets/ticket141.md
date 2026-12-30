# ticket141 — Release 6: cost visibility and usage management

PR: #141
Branch: `codex/paid-readiness-release-6`

## Problem / goal

Complete frontend Release 6 tasks F6 and F16 from
[`docs/PAID_CUSTOMER_READINESS.md`](../PAID_CUSTOMER_READINESS.md), paired with backend PR #959
(B13, B15, BD8). Show modelled cost and observed AWS billing evidence separately and accurately.

## Current repo state

- Plan details exposed a modeled monthly range as expandable raw data. The candidate now leads with
  the range, included component ranges, pricing catalog, estimate date and supplied assumptions.
- AWS Budget actual and forecast values now appear beside the full-month estimate with source and
  current-month provenance. The display explains these are project-level charges, may include
  earlier revisions, and are not a like-for-like comparison.
- The backend may return no actual spend while billing data is unavailable or delayed. The UI must
  not replace this with zero or present a forecast as an actual charge.

## Research / references used

- [`docs/PAID_CUSTOMER_READINESS.md`](../PAID_CUSTOMER_READINESS.md) — canonical 58-task plan.
- [`docs/API_INTEGRATION.md`](../API_INTEGRATION.md) — supported spend and plan response contracts.
- [`src/pages/PlanPage.tsx`](../../src/pages/PlanPage.tsx) and
  [`src/pages/SpendLimitPanel.tsx`](../../src/pages/SpendLimitPanel.tsx) — current customer UI.
- [`docs/RELEASE_6_COST_VISIBILITY.md`](../RELEASE_6_COST_VISIBILITY.md) — release acceptance.

## Work planned for the PR

- Present cost range, component detail, evidence source, assumptions, exclusions and estimate
  limitations in plain language.
- Pair the estimate with current-month AWS actual and forecast only when the backend provides
  supported data, and retain the billing window and source labels.
- Keep the configured AWS budget limit distinct from the plan estimate and actual charge.
- Add browser and contract coverage for available, delayed and absent billing values.

## Acceptance criteria

| Task                 | Acceptance criterion                                                                                                               | Status                                                                 |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| F6                   | Plan cost review clearly shows estimate coverage, assumptions, exclusions and limitations.                                         | Hosted verification passed.                                            |
| F16                  | Actual AWS charges and forecasts are distinguishable from the estimate and budget limit; missing actual data is not shown as zero. | Hosted verification and browser acceptance passed.                     |
| Backend coordination | B13/B15/BD8 sources, time window and entitlement boundaries remain authoritative in backend PR #959.                               | Backend implementation underway; live billing comparison remains open. |

## Acceptance status

F6/F16 passed hosted verification after rebasing on current main in run
[52663811312](https://github.com/Bepoadewale/davdeploy-frontend/actions/runs/52663811312). B13 is
still open until actual charges are traceable to a representative estimate and billing period.

## Tests / validation performed

- No local test suite was run, per the project workflow.
- Added component and spend panel contracts for visible estimate evidence, actual/forecast provenance,
  and unavailable actual values.
- Full frontend GitHub Actions verification and browser acceptance are required after implementation.

## Evidence files produced

- [`docs/test/test141.md`](../test/test141.md) — CI and browser evidence; to be completed on the
  candidate run.

## Boundaries

- The browser displays backend evidence and does not calculate authoritative AWS prices or billing
  totals.
- An estimate, AWS budget alert or forecast is not a hard spending cap.
- No customer AWS resources or billing configuration are changed by this PR.

## Follow-up work

- Complete F6/F16 with backend PR #959 in the coordinated Release 6 candidate.
- Mark B13 incomplete until actual-charge evidence for representative workloads is available and
  traceable to a billing source and period.
