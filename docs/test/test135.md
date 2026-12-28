# test135 - deploy on push panel

## Commands executed

```text
npm run verify
```

## Result

`npm run verify` passed locally: 207 tests, formatting, lint, type checking, the API contract check, the public environment check, the production build, the static-hosting checks and the SPA route checks.

## Execution boundary

Tests use mocked `push-deploy` responses. They do not create webhooks, issue secrets or deploy.

## Known limitations

A live push is checked against the deployed backend (backend #944), not in these tests.
