# ticket162: approve apps, and connect an AI app or the CLI

PR: #162
Branch: agents-and-cli

## Problem / goal

Customers should use DavDeploy from their AI app and terminal. The API now supports it; the website has no page to approve an app, see what is connected or find the steps.

## Current repo state

After signing in, everyone goes to Overview, so a waiting approval would be lost.

## Research / references used

- Backend ADR-017 and its routes under `/api/v1/agent-access`.
- Setup steps from the documentation of Claude Code, Codex, Cursor and VS Code.

## Work planned for the PR

- `/authorize`: who is asking, where it returns, what it may do. Deploying is never ticked in advance.
- `/agents`: connected apps with Disconnect, and copy-and-paste steps.
- Return to a waiting approval after signing in.

## Acceptance criteria

- An approval survives signing in. Only what is ticked is granted.
- An unverified name is shown as unverified. An unsafe return address is never followed.
- Every wait shows progress, and both pages fit a phone.

## Acceptance status

Met on desktop and phone sizes with fixture answers.

## Tests / validation performed

- `npm run verify` and the browser tests of both pages.

## Evidence files produced

- docs/test/test162.md.

## Boundaries

No change to how people sign in.

## Follow-up work

- A hosted sign-in from the CLI and from a real AI app.
