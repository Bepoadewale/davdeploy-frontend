# ticket139 — Release 4: recovery and customer lifecycle

PR: #139
Branch: codex/paid-readiness-release-4

## Problem / goal

Complete frontend Release 4 tasks F10 and F15 from
[`docs/PAID_CUSTOMER_READINESS.md`](../PAID_CUSTOMER_READINESS.md), paired with backend DavDeploy
PR #958.

## Current repo state

- The plan page reported incomplete teardown generically even though the backend validates
  individual survivor records.
- Settings had no request history for workspace data export/deletion. The API previously implied
  an export was ready when only audit evidence was returned.
- AWS and GitHub access removal are customer-controlled steps; metadata disconnection alone does
  not remove the AWS role stack or GitHub App installation.

## Research / references used

- [`docs/PAID_CUSTOMER_READINESS.md`](../PAID_CUSTOMER_READINESS.md) — F10/F15 acceptance.
- Backend [Release 4 PR #958](https://github.com/Bepoadewale/davdeploy/pull/958) — customer-safe
  teardown outcome and tenant-scoped request history.
- [`docs/API_INTEGRATION.md`](../API_INTEGRATION.md) — consumed API contract.
- [`docs/CUSTOMER_OFFBOARDING.md`](../CUSTOMER_OFFBOARDING.md) — AWS/GitHub removal procedure.

## Work planned for the PR

- Show each validated teardown survivor and its observed state while preserving snapshot reporting.
- Let workspace administrators request export/deletion and see durable request status without
  implying processing is complete; let them fetch the short-lived link for a verified `READY`
  export.
- Explain the customer-owned AWS and GitHub access removal steps.

## Acceptance criteria

| Task        | Acceptance criterion                                                                                           | Status                                                                                                                                                                                                                                                              |
| ----------- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F10         | Incomplete teardown lists backend-validated survivors; retained/discarded snapshots remain accurate.           | Implemented; frontend CI passed; hosted rendering pending.                                                                                                                                                                                                          |
| F15         | Administrators can request exports/deletion, track status and download a verified ready export.                | Request history, export links, typed workspace-deletion confirmation, and truthful completion/failure states including managed-secret and S3-version counts are implemented. Fresh frontend CI, backend #958 deployment and hosted API verification remain pending. |
| B11 support | Customer offboarding docs explain AWS role-stack and GitHub app removal plus workspace export/deletion status. | Documented; live removal verification pending.                                                                                                                                                                                                                      |

## Acceptance status

Earlier frontend CI validates request history and download-link refresh. The current candidate adds
the two-step deletion flow; fresh CI and hosted customer behavior have not been certified. Customer-
owned access is not removed by the UI.

## Tests / validation performed

- No local tests were run, following the owner's CI-first instruction.
- Frontend CI run `52629098372` passed `verify`, `browser-acceptance`, `pr-evidence`, and `secrets`
  on commit `bdb8974`.
- Run `52633551260` passed all jobs after rerunning its one failed verify job on the docs-updated
  head `ecd9124`; the initial verify attempt had a transient async-hook failure in an existing
  plan-revision test.
- Earlier CI findings and fixes are recorded in [`test139.md`](../test/test139.md).
- No customer data request or workload mutation was sent to production.
- The new export download controls and retention/size limits are not yet covered by the passing CI
  run; a fresh GitHub run is required for this candidate.

## Evidence files produced

- [`docs/test/test139.md`](../test/test139.md) — CI and hosted execution boundary.

## Boundaries

- The UI reports only backend-validated teardown evidence.
- Submitting a request is not processing completion.
- The customer owns removal of AWS role stacks and GitHub App installation.
- No customer workload is approved, applied, or destroyed by this PR.

## Follow-up work

- Rerun browser acceptance and CI after formatting and evidence updates.
- Merge after backend #958 is merged and deployed; then verify status rendering in a test workspace.
- Keep Release 4 open until export/deletion processing and the remaining recovery/offboarding evidence
  are complete.
