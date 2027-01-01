# test151: GitHub connect flow

## Commands executed

- `npx vitest run src/pages/GitHubCallbackPage.test.tsx src/pages/connectedRoutes.test.tsx`: 14 passed.
- `npm run verify`: passed.

## Result

- code + state → POST /api/v1/github/connect → Connections.
- An install redirect without state → authorize_url, with no POST.
- A refusal shows its message and a link back.

## Execution boundary

Local tests. The live round trip follows the backend deploy and the GitHub App's callback setting.

## Known limitations

- If sign-in is needed on return from GitHub, the customer starts the connect flow again from Connections.
