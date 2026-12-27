# ticket122: spend alerts come from the one customer stack

PR: #122
Branch: feat/spend-role-update

## Problem / goal

The product owner wants one customer stack, updated whenever it changes. Backend #896 moved spend alerts into the deploy role's stack. The spend panel's "Turn on spend alerts in AWS" button, which created a second stack, no longer applies.

## Current repo state

The panel offered a quick-create link for a separate spend role. The deploy page showed a role update as a stack and template only.

## Research / references used

Backend #896: a spend limit whose role is outdated reads `ROLE_UPDATE_REQUIRED`, with `budget.role_update`. A `role_update` can now carry `parameters` (`ApplyTemplateUrl`, for a one-link connection's parent stack).

## Work planned for the PR

- A shared `RoleUpdateInstructions` component: the stack to update, its template, any parameter to set, and keep the rest. Both the deploy page and the spend panel use it.
- The spend panel shows that update for `ROLE_UPDATE_REQUIRED`; the second-stack button is gone.
- `RoleUpdate` contract type.

## Acceptance criteria

An outdated stack shows the same one update on both pages, including the parameter for a one-link connection.

## Acceptance status

Met in unit tests.

## Tests / validation performed

`npm run verify` and `npx playwright test`: passed.

## Evidence files produced

None.

## Boundaries

Display only.

## Follow-up work

None.
