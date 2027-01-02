# ticket160: progress on sign-out, and a browser test of every wait

PR: #160
Branch: progress-every-action

## Problem / goal

Sign-out changed the page at once while the server was still ending the session, and hid a failure. Sign-in and the actions that change data had no browser test of their progress.

## Current repo state

- #158 shows progress on the other waits.
- A refused comment or invitation erases what was typed.
- On a phone, a connected AWS account makes Connections wider than the screen, and Sign out is below the edge of a menu that does not scroll.

## Research / references used

Chromium at desktop and iPhone 13 sizes, with slow fixture answers.

## Work planned for the PR

- Sign-out waits for the server, with progress, for up to 15 seconds, and says so if it could not be confirmed.
- Browser tests for the authenticator code, sign-out and the actions that change data.
- Keep refused text; fix the two phone layouts.

## Acceptance criteria

- From the authenticator code to the workspace, a bar is in every frame and never goes back.
- Each tested action fills only its own button.

## Acceptance status

Met in browser tests on desktop and phone sizes.

## Tests / validation performed

- `npm run verify` and `npm run test:browser`.

## Evidence files produced

- docs/test/test160.md.

## Boundaries

The tests answer for Cognito and the API; no account or cloud resource is used.

## Follow-up work

- None.
