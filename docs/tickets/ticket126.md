# ticket126: show the live service; discover a new region before planning; offer static websites

## Problem / goal

- Once a service is deployed, the customer has to open the AWS console to see whether it is up, what it logs, and whether requests fail. Backend #911 reads these into `GET /api/v1/projects/{project_id}/operations`.
- The new-plan page offers eu-west-1, but connecting discovers only us-east-1, so a plan in eu-west-1 failed with "no verified inventory for this region".
- A plain HTML site got no plan, because every product type needs a runtime.

## Current repo state

- The plan page shows the spend limit and app settings, but nothing of the running service.
- The new-plan page goes straight to repository discovery.

## Research / references used

- Backend #911 (operations) and #912 (the CLI and MCP get the same region discovery and "Static website" choice).
- `ConnectionsPage.verifyConnection`: `aws-verify` and its job polling.

## Work planned for the PR

- `OperationsPanel`: health headline, endpoint, request and error totals, hourly bars for requests, errors and latency, the newest log lines, deploy history, and the stack update when the stack is older.
- `ensureRegionInventory` (`src/utils/regionInventory.ts`): before planning, discover the plan's region when the connection has no inventory of it.
- A "Static website (HTML, no server)" product type.
- Contract routes: `operations`, `aws-verify` and `inventory-snapshots`.

## Acceptance criteria

- A deployed project's plan page shows its health, endpoint, totals, charts, logs and history. Before a deploy, it says what will appear.
- A plan in a region without inventory discovers it first; a failed discovery stops the plan with its error.

## Acceptance status

Met in unit and browser tests. Live in the browser certification.

## Tests / validation performed

- `npm run verify`: 189 tests passed; 68 operations validated.
- `npx playwright test`: 19 passed, 1 skipped.

## Evidence files produced

- `src/pages/OperationsPanel.test.tsx`
- `docs/test/test126.md`

## Boundaries

- The panel reads 24 hours. Alarms and rollback come in later PRs.

## Follow-up work

- Alarms and one-click rollback in the panel.
