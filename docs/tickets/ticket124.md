# ticket124: application settings and secrets on the plan page

PR: #124
Branch: app-settings-panel

## Problem / goal

Backend #900 added project settings: plain environment variables, and secrets whose values DavDeploy writes straight to Secrets Manager in the customer's account. Customers need a page to set them without using the API.

## Current repo state

- The plan page shows the spend limit panel for the project. It has nothing for settings.
- `contracts/openapi-v1.json` predates the four `app-settings` routes.

## Research / references used

- Backend `docs/architecture/app-settings.md` and the routes in `main.py` (#900).
- `SpendLimitPanel.tsx`, as the pattern for a project panel on the plan page, and `RoleUpdateInstructions`.

## Work planned for the PR

- `AppSettingsPanel.tsx`:
  - lists variables and secret names (never values);
  - edits variables as `NAME=value` lines;
  - saves a secret from a password field, then clears the field;
  - deletes a secret;
  - names the one stack update when the deploy role predates secrets.
- Shown on the plan page for every blueprint except the static website. Only administrators can change settings.
- `AppSettings` contract types, the four routes in `scripts/check-api-contract.mjs`, and `contracts/openapi-v1.json` from backend main.

## Acceptance criteria

- Secret values are never shown and never kept in the page after they are sent.
- Variables are saved exactly as `NAME=value` lines say, and malformed lines are refused with their line number.
- A `role_update_required` refusal shows the stack to update.

## Acceptance status

Implemented and tested locally.

## Tests / validation performed

See `docs/test/test124.md`.

## Evidence files produced

- `src/pages/AppSettingsPanel.test.tsx`

## Boundaries

- Live certification runs after the control plane and the customer stack are updated (backend follow-up).

## Follow-up work

- Show the settings a plan binds in the plan review.
