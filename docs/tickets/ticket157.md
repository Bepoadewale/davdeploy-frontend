# ticket157: load large workspaces

PR: #157
Branch: load-large-workspaces

## Problem / goal

On 2027-01-02, Activity failed with status 500 in a workspace with 5,903 events, the Overview review queue timed out with 116 waiting plans, and Settings was slow when the API had been quiet.

## Current repo state

- Activity asks for the whole history at once.
- Overview shows nothing until the review queue succeeds or fails.
- Settings sends six requests at once, which can start several slow new API instances.

## Research / references used

- The live pages, and the API logs for the same minutes.
- Backend PR #1033, which adds GET /api/v1/workspace/activity and GET /api/v1/workspace/settings.

## Work planned for the PR

- Load activity 100 events at a time, newest first, with "Show older activity".
- Load the review queue beside the rest of Overview, with its own loading and retry states.
- Load Settings with one request.
- Wait 30 seconds for a request, not 15: the API can hold one for 20 seconds while a paused database wakes.
- Update the API contract copy.

## Acceptance criteria

- Activity opens with any number of events.
- Overview shows its totals while the queue loads.
- Settings sends one request.

## Acceptance status

Met in tests. The live check follows the deploy.

## Tests / validation performed

- `npm run verify`: passed, 0 vulnerabilities.

## Evidence files produced

- docs/test/test157.md.

## Boundaries

- Search, filters and the download on Activity cover the events loaded so far; the page says so.
- Merge only after backend #1033 is deployed.

## Follow-up work

- None.
