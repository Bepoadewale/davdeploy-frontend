# ticket125: set the health check path in the settings panel

PR: #125
Branch: app-health-path

## Problem / goal
Backend #909 made the health check path a project setting, after a live container deploy of an app without `/healthz` never became healthy. A customer using the web app needs to see and set it next to their other settings.

## Work
- The settings panel shows the path the service is checked at, and administrators can set or clear it (`PUT /api/v1/projects/{id}/app-settings/health-path`). The path is validated in the page as well as in the API.
- `AppSettings.health_path` in `contracts.ts`. The route is added to `check-api-contract.mjs`, and `contracts/openapi-v1.json` is copied from backend #909.

## Acceptance
- Saving sends `{health_path}`. A path without a leading `/` is refused in the page.

## Validation
- See docs/test/test125.md.
