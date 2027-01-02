# ticket164: change what a connected app may do

PR: #164
Branch: agent-permissions

## Problem / goal

People need to give an AI app more or fewer permissions without connecting it again.

## Current repo state

The page lists permissions and offers only Disconnect.

## Research / references used

- Backend #1040 and ADR-017.

## Work planned for the PR

- Change permissions beside each AI app, with a warning before deploying is turned on.
- A line that explains it.

## Acceptance criteria

- Saving shows progress and the list then shows the new permissions.
- The CLI, whose permission is fixed, has no such button.

## Acceptance status

Met on desktop and phone sizes with fixture answers.

## Tests / validation performed

- `npm run verify` and the browser tests of the page.

## Evidence files produced

- docs/test/test164.md.

## Boundaries

No change to how an app is first approved.

## Follow-up work

- A hosted change, after release.
