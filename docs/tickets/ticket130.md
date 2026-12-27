# ticket130: follow the CLI and MCP conventions for retries and plan defaults

PR: #130
Branch: uniform-client-conventions

## Problem / goal

The browser, the CLI and the MCP server should behave the same way for the same action. A comparison of their API calls found three differences.

- **Retries:** the CLI and MCP client retry a gateway error (502, 503, 504) after 2, 5 and 10 seconds. They do this for a read, a request carrying its Idempotency-Key, or a read-only check such as permission preflight. The browser retried reads once after 200 ms, also on 408 and 429. It marked its idempotent requests (intent, plan run, replan, apply, rollback) and permission preflight as never to be retried.
- **New plan defaults:** the CLI and MCP `start_plan` default to a $250 budget and the "Web application" workload; the browser form defaulted to $500 and "AI API".
- **Connection choice:** fixed separately in #129.

## Current repo state

- `ApiClient` held its own retry rule. Call sites passed `retrySafe: false` next to an Idempotency-Key.

## Research / references used

- `apps/api/src/davdeploy/client.py` (`ProductApiClient.request`, `RETRY_DELAYS_SECONDS`) and `lifecycle_client.py` (`start_plan` defaults, `preflight(retry_safe=True)`) in the backend.

## Work planned for the PR

- `ApiClient` retries 502, 503 and 504 after 2, 5 and 10 seconds when the request is a read, carries an Idempotency-Key, or is marked `retrySafe`. A plain mutation is never repeated.
- Calls that carry a key drop `retrySafe: false`. Permission preflight is `retrySafe: true`.
- The New plan form defaults to $250 and "Web application".

## Acceptance criteria

- The browser retries what the CLI retries, with the same waits, and never a plain mutation.
- The form's defaults match `start_plan`'s.

## Acceptance status

Met in unit and browser tests.

## Tests / validation performed

- `npm run verify`: passed (197 unit tests).
- `npx playwright test`: 19 passed, 1 skipped.

## Evidence files produced

- `src/api/client.test.ts`: the retry convention.
- `src/pages/workflows.test.tsx`: the defaults.

## Boundaries

- The CLI keeps a per-call Idempotency-Key and the browser keeps its per-plan apply key. Both make a retried request the same request.

## Follow-up work

- None.
