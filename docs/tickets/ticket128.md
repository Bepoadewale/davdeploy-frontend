# ticket128: roll back to the previous healthy deploy from the live service panel

## Problem / goal

Backend #916 plans the previous healthy deploy again. The live service panel should offer it in one click.

## Current repo state

- The live service panel shows health, metrics, logs, alarms and history, with no rollback.

## Research / references used

- Backend #916: `POST /api/v1/projects/{project_id}/rollback` with an Idempotency-Key, which returns the new plan run.

## Work planned for the PR

- A "Roll back to the previous healthy deploy" button, shown when the history has an earlier healthy deploy. It requests the rollback plan and opens its plan page for review and approval.

## Acceptance criteria

- The button posts with an Idempotency-Key and opens the rollback's plan. It is hidden without an earlier healthy deploy.

## Acceptance status

Met in unit and browser tests.

## Tests / validation performed

- `npm run verify`: 194 tests passed; 71 operations validated.
- `npx playwright test`: 19 passed, 1 skipped.

## Evidence files produced

- `src/pages/OperationsPanel.test.tsx`
- `docs/test/test128.md`

## Boundaries

- Approval stays a separate, explicit step on the plan page.

## Follow-up work

- None.
