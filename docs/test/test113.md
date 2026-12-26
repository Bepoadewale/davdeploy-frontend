# test113

## Commands executed

- `npx vitest run src/pages/novaLifecycle.test.ts src/pages/workflows.test.tsx`
- `npm ci --no-audit --no-fund`, then `npm run verify`

## Result

- Focused tests: 35 passed. They include `liveEndpoint` (finished deploys, active and failed
  runs, later teardowns, unsafe values) and the plan page rendering "Live at" as a safe link.
- `npm run verify`: passed, with 26 test files, 154 tests, and the lint, typecheck, contract,
  public-env, build, static and SPA checks.

## Execution boundary

Local tests with a mocked API. A hosted deploy shows the first live address after backend
PR #830 is deployed.

## Known limitations

Deploys recorded before backend PR #830 carry no address, so they show none.
