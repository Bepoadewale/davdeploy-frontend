# ticket138 — Release 3: usage limits and safe retries

PR: #138
Branch: codex/paid-readiness-release-3

## Problem / goal

Complete frontend task F14 from
[`docs/PAID_CUSTOMER_READINESS.md`](../PAID_CUSTOMER_READINESS.md), paired with
backend DavDeploy PR #957. Preserve the backend's organization throttle details
and explain the safe retry window where a plan request is made.

## Current repo state

- Backend Release 3 implements a shared durable organization bucket: five
  requests per minute with a two-request burst allowance.
- Backend HTTP 429 responses include `organization_rate_limited`, the retry
  delay, limit values, and a `Retry-After` header.
- PR #137 (Release 2) is the base branch for this stacked PR and must merge
  first. Backend #957 must pass CI and deploy before hosted browser
  certification.
- The browser currently turns object-valued FastAPI `detail` into an
  unhelpful message and discards the throttle metadata.

## Research / references used

- [`docs/PAID_CUSTOMER_READINESS.md`](../PAID_CUSTOMER_READINESS.md) — task F14
  and release acceptance.
- Backend [organization rate-limit policy](https://github.com/Bepoadewale/davdeploy/blob/main/docs/security/ORGANIZATION_RATE_LIMITS.md)
  — server-owned policy and response fields.
- [`src/api/client.ts`](../../src/api/client.ts) — API error translation.
- [`src/pages/DeploymentActions.tsx`](../../src/pages/DeploymentActions.tsx)
  — plan-generation feedback surface.

## Work planned for the PR

| Criterion                                                                                                                  | Status                     |
| -------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Preserve the backend error code, `Retry-After`, and validated retry/limit metadata in `ApiError`.                          | Implemented; CI pending    |
| Explain that the organization limit is five requests per minute plus a two-request burst and show when retry is available. | Implemented; CI pending    |
| Make clear that throttling did not start or deploy a workload; do not retry automatically.                                 | Implemented; CI pending    |
| Cover structured 429 parsing and accessible plan-action feedback in GitHub CI.                                             | Committed; CI pending      |
| Certify the browser against the deployed API without approving or applying a customer plan.                                | Pending backend deployment |

## Acceptance criteria

The customer sees the server-provided rate limit and retry delay when plan
generation is throttled. The browser preserves the backend error code, avoids
automatic retries, and makes clear that the request did not change AWS
infrastructure. GitHub CI covers response parsing and accessible feedback.

## Acceptance status

Implementation and regression coverage are committed. GitHub CI and hosted
certification are pending.

## Tests / validation performed

- No local tests will be run, following the owner's CI-first instruction.
- Required evidence is the frontend GitHub Actions verification and browser
  acceptance run. Hosted certification is recorded only after backend #957 is
  deployed.

## Evidence files produced

- [`docs/test/test138.md`](../test/test138.md).

## Boundaries

- The browser displays server-owned policy values; it does not enforce the
  limit or authorize organization membership.
- A throttled request is a plan-generation response, not a deployment result.
- No automatic replay is added for HTTP 429, and no customer plan is approved,
  applied, or destroyed by this change.

## Follow-up work

- Merge #137 first, then retarget this stacked PR to `main`.
- After backend #957 deploys, verify the displayed throttle response with the
  authorized test organization and record hosted evidence.
