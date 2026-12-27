# test128 - rollback from the live service panel

## Commands executed

- `npm run verify`
- `npx playwright test`

## Result

- `npm run verify`: 194 unit tests passed, 2 of them new in `OperationsPanel.test.tsx`; 71 frontend operations validated against the backend contract.
- `npx playwright test`: 19 passed, 1 skipped.

## Execution boundary

Unit and browser tests against a fake API. The live rollback is exercised with backend #916.

## Known limitations

None in the tests.
