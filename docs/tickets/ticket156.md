# ticket156: load a page of plan history in one request

PR: #156
Branch: history-one-request

## Problem / goal

After #155, opening History still sent about 30 API requests. On 2027-01-01 Cloudflare blocked them in the live site: its rule allows 20 API requests per address in 10 seconds.

## Current repo state

- History loads ten projects, with three requests each.

## Research / references used

- The Cloudflare rule "Limit API bursts per client IP" and the live History page.
- Backend PR #1031, which adds GET /api/v1/workspace/plan-history.

## Work planned for the PR

- Read each page of ten projects from the new endpoint.
- Remove the per-project requests and the mapLimited helper they needed.
- Update the API contract copy.

## Acceptance criteria

- Opening History sends one plan-history request, and "Show more projects" sends one more.

## Acceptance status

Met in tests. The live check follows the deploy.

## Tests / validation performed

- `npm run verify`: passed, 0 vulnerabilities.

## Evidence files produced

- docs/test/test156.md.

## Boundaries

- The Cloudflare rule is unchanged.
- Merge only after backend #1031 is deployed.

## Follow-up work

- None.
