# ticket109 — Plan history shows current status, and times are shown in the viewer's zone

PR: [#109](https://github.com/Bepoadewale/davdeploy-frontend/pull/109)

## Problem / goal

Signed-in testing of davdeploy.tech on 25 December 2026 found two display errors.

1. Plan history kept stale claims. Revision 2 of `fitness-backend-nova` read
   "Teardown plan ready · nothing deleted" and "Deployed · healthy" although
   revision 3 had since updated that deployment and torn it down; revision 3
   read "Teardown plan ready · nothing deleted" next to "Torn down · verified".
2. Every time was shifted by the viewer's UTC offset. The API sends UTC times
   without a zone (`2026-12-25T09:30:47.031678`), which JavaScript reads as
   local time, so a viewer in West Africa saw 9:30 for an event at 10:30 local.

## Current repo state

`main` at `c25055d` (PR #108).

## Research / references used

- Live pages `/history`, `/activity`, `/plans/{id}` and the API responses behind them.
- Apply runs of the certification: `87be6f97` (deploy), `39f5c571` (update), `c7938193` (teardown).

## Work planned for the PR

- `revisionStatusLabels` (in `novaLifecycle.ts`) decides the status lines per revision:
  - a plan run is not shown once a later deployment of that revision used or replaced it;
  - a deployment gets "superseded by revision N" when a newer deployment of the same plan exists;
  - with no times from the API, nothing is hidden or marked superseded.
- `serverDate` / `serverTime` (in `utils/serverTime.ts`) read zone-less API times as UTC.
  History, Activity, Overview, Settings, the blog pages and the lifecycle ordering use them.

## Acceptance criteria

- [x] The certification sequence (deploy, update, teardown) shows "Torn down · verified" on
      revision 3 and "Deployed · healthy · superseded by revision 3" on revision 2.
- [x] An unused plan still shows "Plan ready · not applied".
- [x] Deployments of different plans are not compared.
- [x] Zone-less times are read as UTC; times with a zone are unchanged.
- [x] Verification passes.

## Acceptance status

All criteria met locally; checked on davdeploy.tech after merge.

## Tests / validation performed

See `docs/test/test109.md`.

## Evidence files produced

None committed.

## Boundaries

Display only. No API calls added or changed; no Functions or Workers.

## Follow-up work

The API could send zone-qualified times everywhere; this change stays correct either way.
