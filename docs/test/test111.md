# test111

## Commands executed

- `npx vitest run functions`
- `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:contract`,
  `npm run check:public-env`, `npm run build`, `npm run check:static`, `npm run check:spa`,
  `npm audit --omit=dev --audit-level=moderate`
- `npx prettier --check src docs functions`

## Result

- Proxy tests: 5 passed (new: renew after an idle gap; no renewal without cookies).
- Vitest overall: 150 passed. All other steps passed.

## Execution boundary

Local tests with a mocked token endpoint and API. The live idle check follows merge.

## Known limitations

Renewal through the Cognito token endpoint has not yet been observed live; the idle
check after merge confirms it.
