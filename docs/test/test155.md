# test155: faster pages, visible headline, full sitemap and security.txt

Date: 2027-01-01
Execution type: unit tests, production build, local browser screenshots

## Commands executed

- `npm run verify`: format, lint, typecheck, test, contract, public-env, build, static, spa and audit passed.

## Observed result

- A 12-project History page requested 10 projects first, never more than 9 calls at once, then the last 2 on request.
- The sitemap test fails if a public route is missing from it.

## Teardown

- Nothing was created.
