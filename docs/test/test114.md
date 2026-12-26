# test114

## Commands executed

- `npm ci --no-audit --no-fund`, then `npm run verify`

## Result

- `npm run verify`: passed, with 26 test files and 156 tests. Two new tests cover "Plan again" after `APPLY_BUILD_FAILED` posting `/replan`, and no offer for `APPLY_BUILD_IDENTITY_UNCONFIRMED`. The lint, typecheck, contract, public-env, build, static and SPA checks also passed.

## Execution boundary

Local tests against mocked API responses.

## Known limitations

Not exercised in a browser against the hosted API.
