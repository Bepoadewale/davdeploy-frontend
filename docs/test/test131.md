# test131: show why a deploy failed and what to change

## Commands executed

- `npm run verify`

## Result

Passed: format, lint, typecheck, 199 tests, contract, build and audit.

## Execution boundary

Unit tests of `describeApplyRun`. A live failed deploy is checked after backend #934's deploy.

## Known limitations

- None.
