# test119 - one-stack AWS connection

## Commands executed

```text
npm run verify
npx playwright test browser-tests/onboarding.spec.ts -g "bounded stack"
```

## Result

`npm run verify` passed locally: 164 tests, formatting, lint, type checking, the
API contract check, the public environment check, the production build, the
static-hosting and route checks, and `npm audit` with zero vulnerabilities. The
browser acceptance test passed on desktop and mobile.

The backend path was checked on hosted DavDeploy. A new connection's `connect`
link created one stack (CREATE_COMPLETE), and one verify returned VERIFIED plus a
PROFILE_VERIFIED plan role.

## Execution boundary

Tests mock the backend. They open no AWS console and create no roles. The
browser never receives the ExternalId or provider credentials.

## Known limitations

The tests do not create a live stack. The hosted check was run from the API, not
by clicking through this page.
