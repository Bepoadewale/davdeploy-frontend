# ticket118 — offer Plan again when a plan was granted no apply scope

PR: [#118](https://github.com/Bepoadewale/davdeploy-frontend/pull/118)

## Problem / goal

A plan whose runner could grant it no apply scope shows `PLANNING_BOUNDARY_BLOCKED` and can never be approved. The UI said only "This plan was made outside the supported planning boundary." and offered no way forward. The backend now lets such a plan be planned again (davdeploy#859).

## Current repo state

`Plan again` appears in the plan review only for an expired plan.

## Research / references used

- davdeploy#859 `APPLY_SCOPE_UNAVAILABLE` replan reason.

## Work planned for the PR

- Show `Plan again` for `PLANNING_BOUNDARY_BLOCKED`.
- Say what happened truthfully: DavDeploy could not limit its AWS access to this plan, perhaps because something in the account changed outside DavDeploy. Undo that change, then plan again.

## Acceptance criteria

- The blocker text explains the cause and the next step.
- `Plan again` posts to the replan endpoint.

## Acceptance status

Met.

## Tests / validation performed

`npm run verify`: 163 tests passed, and the remaining checks passed.

## Evidence files produced

None.

## Boundaries

Static UI only; no secrets.

## Follow-up work

None.
