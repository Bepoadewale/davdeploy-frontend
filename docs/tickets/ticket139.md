# ticket139: paid-customer readiness release 4 — recovery and customer lifecycle

## Goal

Deliver frontend Release 4 tasks F10 and F15 from `docs/PAID_CUSTOMER_READINESS.md`, paired with backend Release 4 PR #958.

## Current state

The plan view reports an incomplete teardown generically, even though the backend validates individual survivor records. Workspace settings do not yet show data-lifecycle request history or completion state.

## References

- `docs/PAID_CUSTOMER_READINESS.md` — Release 4 scope and exit evidence.
- Backend PR #958 — validated teardown outcome and tenant data-lifecycle request status.
- `docs/API_INTEGRATION.md` — existing plan, teardown and lifecycle request contracts.

## Planned work

- Show each validated teardown survivor and its observed state while preserving retained/discarded snapshot reporting.
- Add customer controls to request export/deletion and view request status without implying processing is complete.
- Cover loading, denied, failure, retry and accessible status behavior.

## Acceptance criteria

- [ ] Incomplete teardown lists only backend-validated customer-safe resource identifiers and states.
- [ ] Retained and discarded database snapshots remain accurately reported.
- [ ] Workspace administrators can request data export or deletion and see durable request status.
- [ ] UI never says an export or deletion is complete based only on request submission.
- [ ] Browser and standard CI checks pass; hosted customer data mutations are not part of this PR.

## Validation

- CI-first per repository owner instruction. Add tests and rely on required GitHub Actions; do not run local tests.
- Record run links and known limitations in `docs/test/test139.md`.

## Status

- [x] Bootstrap ticket created for draft PR.
- [ ] Implementation and verification in progress.
