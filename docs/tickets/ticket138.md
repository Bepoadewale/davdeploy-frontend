# Ticket #138 — Historical Release 3 throttling attempt

## Goal

This was the original frontend attempt for task F14, paired with backend PR
#957. PR #138 was closed before its code reached `main`. The successor is
frontend PR #144, which starts from current `main` and covers the actual
new-plan workflow.

## Current state

- Backend PR #957 is merged and provides organization-scoped limit metadata.
- Frontend PR #138 passed hosted CI but was closed without merging.
- Current implementation and acceptance status are tracked in PR #144 and
  [`docs/tickets/ticket144.md`](ticket144.md).

## References

- [`docs/PAID_CUSTOMER_READINESS.md`](../PAID_CUSTOMER_READINESS.md) — task F14
  and release acceptance.
- Backend [organization rate-limit policy](https://github.com/Bepoadewale/davdeploy/blob/main/docs/security/ORGANIZATION_RATE_LIMITS.md)
  — server-owned policy and response fields.
- [`src/api/client.ts`](../../src/api/client.ts) — API error translation.
- [`src/pages/DeploymentActions.tsx`](../../src/pages/DeploymentActions.tsx)
  — plan-generation feedback surface.

## Planned work and acceptance criteria

| Criterion                                                                                         | Status                         |
| ------------------------------------------------------------------------------------------------- | ------------------------------ |
| Preserve the backend error code, `Retry-After`, and validated retry/limit metadata in `ApiError`. | Passed on the closed candidate |
| Explain the limit and retry guidance on deployment actions.                                       | Passed on the closed candidate |
| Cover structured 429 parsing and deployment action feedback in GitHub CI.                         | Passed on the closed candidate |
| Explain throttling on the new-plan workflow.                                                      | Follow-up in PR #144           |
| Certify the browser against the deployed API without approving or applying a customer plan.       | Still unverified               |

## Validation and evidence

- Historical hosted results are recorded in [`docs/test/test138.md`](../test/test138.md).
- Current work and CI are recorded in [`docs/test/test144.md`](../test/test144.md).

## Boundaries

- The browser displays server-owned policy values; it does not enforce the
  limit or authorize organization membership.
- A throttled request is a plan-generation response, not a deployment result.
- No customer plan was approved, applied, or destroyed by this attempt.

## Follow-up

- Keep #138 closed; continue with #144.
- After backend #957 is deployed, verify the throttled new-plan response with
  the authorized test organization and record hosted evidence.
