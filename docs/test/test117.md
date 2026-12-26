# test117

## Commands executed

- `npm run verify`

## Result

- `npm run verify`: passed, with 162 tests. A new test in `src/pages/ConstraintRevision.test.tsx` checks that the `ATTACHING` text shows and the "served" text does not. The lint, typecheck, contract, build, static and SPA checks also passed.

## Execution boundary

Local tests against mocked API responses.

## Known limitations

Not exercised in a browser against the hosted API.
