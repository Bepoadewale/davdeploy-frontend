# test115

## Commands executed

- `npm ci`, then `npm run verify`

## Result

- `npm run verify`: passed, with 159 tests. Three new tests in `src/pages/ConstraintRevision.test.tsx` cover:
  - the domain field for a static website, which refuses a URL and sends `shop.example.com` for `Shop.Example.com`;
  - no field for other workloads;
  - the panel listing both records as found or not yet found in public DNS.
- The format, lint, typecheck, contract, public-env, build, static and SPA checks and `npm audit` passed.

## Execution boundary

Local tests against mocked API responses.

## Known limitations

Not exercised in a browser against the hosted API; the backend endpoint is exercised in the hosted custom-domain cycle.
