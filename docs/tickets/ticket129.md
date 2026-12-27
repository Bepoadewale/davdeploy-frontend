# ticket129: plan with the connection whose plan role is verified

PR: #129
Branch: plan-with-verified-plan-role

## Problem / goal

Found in the browser certification. The new-plan form used the first VERIFIED connection for the typed account ID. Account 654654474502 has an early discovery-only connection, verified but with no plan role, ahead of the connection whose plan role is verified. The plan was then refused with "plan target must have its exact customer plan-only role verified", and the customer had no way to choose. The CLI passes its connection explicitly, so it was unaffected.

## Current repo state

- `NewPlanPage` picked `cloud.find(account && VERIFIED)`.

## Research / references used

- `GET /api/v1/cloud-connections` for the account: `b9e6faf1` is VERIFIED with plan role NOT_CONFIGURED, and `3964addb` is VERIFIED with plan role PROFILE_VERIFIED.

## Work planned for the PR

- `connectionForPlanning` prefers a verified connection whose plan role is `PROFILE_VERIFIED`, and falls back to any verified one.

## Acceptance criteria

- With both connections, the form plans with the one whose plan role is verified.

## Acceptance status

Met in unit tests. Live: the browser certification rerun uses it.

## Tests / validation performed

- `npm test`: 196 passed. Lint, typecheck and format checks pass.

## Evidence files produced

- `src/pages/cloudConnectionChoice.test.ts`

## Boundaries

- None.

## Follow-up work

- Retire superseded discovery-only connections, so an account lists one connection.
