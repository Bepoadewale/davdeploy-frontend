# test116

## Commands executed

- `npm run verify`

## Result

- `npm run verify`: passed, with 161 tests. Two new tests in `src/pages/ConstraintRevision.test.tsx` cover:
  - choosing Nova 2 Lite on a serverless API sends `model_access`;
  - other workloads show no model choice.
- The format, lint, typecheck, contract, public-env, build, static and SPA checks also passed.

## Execution boundary

Local tests against mocked API responses.

## Known limitations

Not exercised in a browser against the hosted API.
