# Ticket #144 — Release 3 plan throttling feedback

## Problem / goal

Complete frontend task F14 by showing organization plan-generation limits and a safe retry time at the new-plan workflow. A previous attempt, frontend PR #138, was closed before its code reached `main`; this follow-up is based on current `main` and does not reopen that PR.

## Current repo state

- Backend Release 3 PR #957 is merged and provides an organization-scoped 429 response with the policy, retry delay and `Retry-After` metadata.
- The current browser API client discards the structured throttle fields and treats 429 as retryable.
- The new-plan screen displays generic feedback when plan generation is throttled.

## Research / references used

- [Backend organization rate-limit contract](https://github.com/Bepoadewale/davdeploy/blob/main/docs/security/ORGANIZATION_RATE_LIMITS.md)
- [Backend Release 3 PR #957](https://github.com/Bepoadewale/davdeploy/pull/957)
- [Paid customer readiness roadmap, F14](https://github.com/Bepoadewale/davdeploy/blob/main/docs/PAID_CUSTOMER_READINESS.md)

## Work planned for the PR

- Preserve the structured throttle code and validated retry/limit metadata in `ApiError`.
- Do not automatically retry HTTP 429.
- Show organization limit, burst allowance, retry timing and the fact that no AWS infrastructure was changed in the new-plan workflow.
- Keep the same guidance on deployment action errors.
- Cover the client and browser response in hosted CI.

## Acceptance criteria

- A backend `organization_rate_limited` response is rendered as clear guidance on the actual plan-generation workflow.
- The response includes available rate, burst and retry values without inventing missing metadata.
- HTTP 429 is not replayed automatically.
- Hosted verification and browser acceptance pass.
- Hosted response against the deployed API is recorded separately and does not approve or apply a customer plan.

## Acceptance status

- Implementation and browser regression coverage are included in this candidate.
- GitHub Actions checks are pending; no local test suite was run.
- Hosted API rendering has not been certified.

## Tests / validation performed

- `git diff --check` passed before push.
- No local test suite was run, following the repository's CI-first workflow.
- Hosted verification and browser acceptance will be recorded in `docs/test/test144.md` after CI reaches a terminal result.

## Evidence files produced

- [`docs/test/test144.md`](../test/test144.md)
- Hosted workflow run links will be added after completion.

## Boundaries

- The API remains the authority for throttling; the browser only explains its response.
- A 429 response may follow control-plane project and intent creation, but it does not deploy or change AWS infrastructure.
- This change does not approve, apply, or destroy a workload and does not disable rate limits.

## Follow-up work

- After backend #957 is deployed, verify the response with the authorized test organization without approving or applying a customer workload.
- Keep the Release 3 completion gate open until hosted rendering is verified.
