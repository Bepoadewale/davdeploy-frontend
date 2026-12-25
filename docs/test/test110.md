# test110

## Commands executed

- `npm run lint`, `npm run typecheck`, `npm test`, `npm run check:contract`,
  `npm run check:public-env`, `npm run build`, `npm run check:static`, `npm run check:spa`,
  `npm audit --omit=dev --audit-level=moderate`
- `npx prettier --check src docs`
- `npx playwright test`

## Result

- Vitest: 148 passed. New: `healthStep after a teardown` (2 cases) and
  `keeps the administrator overview when the review queue cannot load`.
- Playwright: 15 passed, 1 skipped.
- All other steps passed.

## Execution boundary

Local build and tests. The live check runs against davdeploy.tech after merge.

## Known limitations

None known.
