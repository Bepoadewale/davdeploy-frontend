# ticket125: set the health check path in the settings panel

PR: #125
Branch: app-health-path

## Problem / goal

Backend #909 made the health check path a project setting. The change followed a live container deploy of an app without `/healthz` that never became healthy. A customer using the web app needs to see and set the path next to their other settings.

## Current repo state

- The settings panel (#124) shows variables and secrets only.

## Research / references used

- Backend `PUT /api/v1/projects/{project_id}/app-settings/health-path` (#909) and its OpenAPI contract.

## Work planned for the PR

- The settings panel shows the path the service is checked at, and administrators can set or clear it. The page validates the path as well as the API.
- `AppSettings.health_path` in `contracts.ts`. The route is added to `check-api-contract.mjs`, and `contracts/openapi-v1.json` is copied from backend main.

## Acceptance criteria

- Saving sends `{health_path}`. A path without a leading `/` is refused in the page.

## Acceptance status

Met in unit tests.

## Tests / validation performed

- `npm run verify` and `npx playwright test`; see docs/test/test125.md.

## Evidence files produced

- `src/pages/AppSettingsPanel.test.tsx` (new health check path test).

## Boundaries

- No other page changes.

## Follow-up work

- Check it live in the browser.
