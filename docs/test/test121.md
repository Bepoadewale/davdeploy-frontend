# test121 - project spend limit panel

## Commands executed

- `npm run verify`
- `npx playwright test`
- `SCREENSHOT_DIR=… npx playwright test -g "spend limit"` (screenshots for visual review)

## Result

- `npm run verify`: format, lint, typecheck, 176 unit tests, contract check,
  public env check, build, static and SPA checks passed; 0 vulnerabilities.
- `npx playwright test`: 19 passed, 1 skipped (desktop and mobile), including
  "an administrator sets a project spend limit that AWS Budgets alerts on".
- New unit tests in `src/pages/SpendLimitPanel.test.tsx` cover:
  - display of the limit, addresses and spend;
  - an administrator setting a limit;
  - the browser refusing a non-whole-dollar limit;
  - the one-stack role link;
  - the organization cost-tag note;
  - hiding on a read failure;
  - the token email and email-splitting helpers.

## Execution boundary

All API calls are mocked. No AWS account or budget was touched by these tests.

## Known limitations

- A budget's figures and AWS alert emails can only be checked in a real
  account; that is done after the backend deploy.
