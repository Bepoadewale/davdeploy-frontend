# test120 - database teardown snapshot choice

## Commands executed

```text
npm run verify
npx playwright test
SCREENSHOT_DIR=… npx playwright test -g "database teardown"
```

## Result

`npm run verify` passed: 168 unit tests, formatting, lint, type checking, the
API contract check (58 operations against the synced backend contract), the
public environment check, the production build, the static-hosting and route
checks, and `npm audit` with zero vulnerabilities. Playwright: 17 browser tests
passed on desktop and mobile (1 skipped), including the new database teardown
scenario. Its screenshots show the "Database backup" choice with "keep"
selected, and the finished teardown's note.

## Execution boundary

Tests mock the backend. No teardown runs and no snapshot is touched.

## Known limitations

The hosted discard path is verified with backend #890 against a real Aurora
database, not by clicking through this page.
