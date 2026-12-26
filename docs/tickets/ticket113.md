# ticket113 — show where a healthy deployment answers

PR: [#113](https://github.com/Bepoadewale/davdeploy-frontend/pull/113)

## Problem / goal

After a deploy finished, the plan page said "Deployed and healthy" but never showed where the
workload answers. Customers had to find the CloudFront domain, ECS Express URL or API stage URL
in the AWS console.

## Current repo state

`GeneratedPlanApplyRunSummary` has no address. The "Current status" card shows the state,
description and history link only.

## Research / references used

- Backend PR Bepoadewale/davdeploy#830: apply runs now return `endpoint`, the address the apply
  health checks called. It is set only for `APPLIED_HEALTHY` and `APPLIED_UNHEALTHY`, and only
  as an execute-api, ECS Express or `*.cloudfront.net` https address.

## Work planned for the PR

- Add `endpoint?: string | null` to `GeneratedPlanApplyRunSummary`.
- `liveEndpoint(deployment, teardown)` returns the address only for a finished deploy with no
  teardown started since, and only a plain `https:` URL without credentials.
- The "Current status" card shows "Live at <link>", which opens in a new tab with
  `rel="noopener noreferrer"`.

## Acceptance criteria

- A healthy or unhealthy deploy shows its address as a link.
- Nothing shows while deploying, after a failure, or once a later teardown started.
- Non-https, `javascript:`, credential-bearing or malformed values are never linked.

## Acceptance status

Met.

## Tests / validation performed

- `npx vitest run src/pages/novaLifecycle.test.ts src/pages/workflows.test.tsx`: 35 passed.
- Clean `npm ci` then `npm run verify`: passed (26 files, 154 tests, build and static checks).

## Evidence files produced

`docs/test/test113.md`.

## Boundaries

- The browser only presents the address the API returned. It does not decide health or reach
  the workload.
- A serverless API stage is IAM-authorized, so opening it in a browser returns 403. The address
  is still the right one to call with signed requests.

## Follow-up work

None.
