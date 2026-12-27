# ticket127: move a connection into one stack; show a live service's alarms

## Problem / goal

- Connections made before one-stack setup keep their roles in three stacks. Backend #914 issues a CloudShell script that nests them in one connect stack, keeping the roles and the ExternalId. The connections page should offer it.
- Backend #913 creates CloudWatch alarms that AWS emails to the spend-alert recipients. The live service panel should show them.

## Current repo state

- The connections page has no way to move a connection. The live service panel (#126) shows health, metrics and logs, but no alarms.

## Research / references used

- Backend #913 (`alarms`, `alarm_recipients` in `GET …/operations`) and #914 (`POST …/one-stack-migration` and `…/complete`).

## Work planned for the PR

- `OneStackMigration`: for an administrator on a verified three-stack connection. It downloads the script as a file, never showing it, because it holds the ExternalId. It then explains the CloudShell step and records the move with "I ran it".
- `OperationsPanel`: each alarm and its state, and who AWS emails. Without recipients, it says how to get alarms.
- Contract routes for the migration.

## Acceptance criteria

- The script is downloaded and never rendered. "I ran it" posts `…/complete` and reloads the connections.
- Alarms show their state and their recipients.

## Acceptance status

Met in unit and browser tests.

## Tests / validation performed

- `npm run verify`: 192 tests passed; 70 operations validated.
- `npx playwright test`: 19 passed, 1 skipped.

## Evidence files produced

- `src/pages/OneStackMigration.test.tsx`, `src/pages/OperationsPanel.test.tsx`
- `docs/test/test127.md`

## Boundaries

- The CloudShell step stays with the customer: a setup link cannot import existing stacks.

## Follow-up work

- One-click rollback.
