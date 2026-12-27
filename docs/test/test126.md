# test126 - live service panel, region discovery, static websites

## Commands executed

- `npm run verify`
- `npx playwright test`

## Result

- `npm run verify`: 189 unit tests passed, 6 of them new in `OperationsPanel.test.tsx`; 68 frontend operations validated against the backend contract.
- `npx playwright test`: 19 passed, 1 skipped.

## Execution boundary

Unit and browser tests against a fake API. The live page is checked against backend #911 and #912 in the browser certification.

## Known limitations

None in the tests.
