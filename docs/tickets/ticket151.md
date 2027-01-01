# ticket151: connect GitHub per workspace

## Problem / goal

The backend (davdeploy #1010) now binds GitHub installations to the workspace that connects them through the App's OAuth flow. The Connections page only linked to a fixed, unset install URL, and had nowhere for GitHub to return to.

## Current repo state

- ConnectionsPage showed "Open GitHub authorization" in a new tab when `install_url` was set, which it never was live.

## Research / references used

- GitHub returns to the App's callback URL with `code`, and with `state` when the flow started with one. A plain install redirect may carry only `installation_id` and `setup_action`.

## Work planned for the PR

- `/connections/github/callback` (signed-in). With `code` and `state` it POSTs `/api/v1/github/connect` and returns to Connections. Otherwise it drops any unsigned code and sends the browser through `authorize_url`, which comes straight back with both.
- Connections offers "Install the GitHub app" and "Connect an existing installation" / "Refresh repository access", in the same tab.

## Acceptance criteria

- A code is only ever sent with the workspace-signed state.
- API refusals are shown, with a way back.

## Acceptance status

Met in tests.

## Tests / validation performed

- src/pages/GitHubCallbackPage.test.tsx (3 cases); connectedRoutes.test.tsx updated. `npm run verify` passed.

## Evidence files produced

- docs/test/test151.md.

## Boundaries

- Frontend only; binding and access checks are server-side.

## Follow-up work

None.
