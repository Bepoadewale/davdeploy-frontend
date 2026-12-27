# test129 - plan with the connection whose plan role is verified

## Commands executed

- `npm test`
- `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run check:contract`
- `npx playwright test`

## Result

- `npm test`: 196 unit tests passed, 2 of them new in `cloudConnectionChoice.test.ts`.
- Lint, typecheck and format pass; 71 frontend operations validated against the backend contract.
- `npx playwright test`: 19 passed, 1 skipped.

## Execution boundary

Unit and browser tests against a fake API. Live, the browser certification on davdeploy.tech plans with this choice.

## Known limitations

An account can still list a superseded discovery-only connection; the form now skips it for planning.
