# ticket133: document the permission check job and require its status endpoint

PR: #133
Branch: docs-permission-check-job

## Problem / goal

Since #132, the website polls `GET …/permission-preflight`, but the contract check didn't require that operation. The OpenAPI snapshot predated it, and the API integration doc described a single request.

## Current repo state

- `contracts/openapi-v1.json` lacked the `GET`. `scripts/check-api-contract.mjs` required only the `POST`.

## Research / references used

- Backend `contracts/openapi-v1.json` after #938.

## Work planned for the PR

- Refresh the OpenAPI snapshot from the backend, and require the `GET`.
- `docs/API_INTEGRATION.md`: the job and its polling, `failure_guidance` and `failure_reason`.
- `docs/TESTING.md`: the permission check is polled.

## Acceptance criteria

- `npm run check:contract` fails if the status endpoint disappears.

## Acceptance status

Met.

## Tests / validation performed

- `npm run verify`: passed.

## Evidence files produced

- `contracts/openapi-v1.json`, `scripts/check-api-contract.mjs`

## Boundaries

- No application code changes.

## Follow-up work

- None.
