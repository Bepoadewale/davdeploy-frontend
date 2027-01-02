# ticket161: browser test of the remaining progress controls

PR: #161
Branch: progress-remaining-controls

## Problem / goal

ticket160 left some controls without a browser test of their progress.

## Current repo state

All controls use the shared progress components; the tests cover only some.

## Research / references used

A list of every `ActionButton`, `ActionSelect`, `WaitProgress` and `PageLoading` in `src`.

## Work planned for the PR

Test the rest: connecting, attaching and moving AWS accounts, rollback, plan recovery, teardown, workspace deletion, new plan steps, history, activity, comments, status, GitHub return, sign-up, password reset and authenticator setup.

## Acceptance criteria

Each control counts up while the fixture server is slow.

## Acceptance status

Met on desktop and phone sizes.

## Tests / validation performed

- `npm run verify` and `npm run test:browser`.

## Evidence files produced

- docs/test/test161.md.

## Boundaries

Tests only; no page changes.

## Follow-up work

- None.
