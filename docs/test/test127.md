# test127 - one-stack migration and live service alarms

## Commands executed

- `npm run verify`
- `npx playwright test`

## Result

- `npm run verify`: 192 unit tests passed, 3 of them new (one in `OneStackMigration.test.tsx`, two in `OperationsPanel.test.tsx`); 70 frontend operations validated against the backend contract.
- `npx playwright test`: 19 passed, 1 skipped.

## Execution boundary

Unit and browser tests against a fake API. The migration itself was run live on the owner's connection (backend #914).

## Known limitations

None in the tests.
