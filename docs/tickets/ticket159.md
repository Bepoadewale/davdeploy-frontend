# ticket159: wake-up hint and live results for progress

PR: #159
Branch: progress-live-results

## Problem / goal

The hint said a wake-up takes up to 30 seconds. The live check took 30.1 seconds.

## Current repo state

#158 is live and shows progress on every wait.

## Research / references used

The live site on 2027-01-02, with the database asleep and then awake.

## Work planned for the PR

- Say "about 30 seconds".
- Record the live results.

## Acceptance criteria

The hint matches what was measured.

## Acceptance status

Met.

## Tests / validation performed

- `npm run verify`.

## Evidence files produced

- docs/test/test159.md.

## Boundaries

Text and documents only.

## Follow-up work

- None.
