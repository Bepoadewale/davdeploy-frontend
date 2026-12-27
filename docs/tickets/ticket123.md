# ticket123: bring the frontend documentation up to date

PR: #123
Branch: docs/current-state-2026-12-27

## Problem / goal

The owner asked for the documentation to be made current. The frontend docs dated from October and November, before deployments, the one-stack AWS connection, spend limits and the blog.

## Current repo state

- `docs/FRONTEND_ROUTES.md` lacked `/blog`, `/blog/:slug` and `/blog/manage`.
- `docs/ARCHITECTURE.md` named `pages.dev` or a "future domain", and said contract checking was planned.
- `docs/API_INTEGRATION.md` listed no deployment, role-update or spend endpoints.
- `docs/TESTING.md` didn't mention the deploy or spend tests.

## Research / references used

- `src/App.tsx` routes, and the API paths used under `src/`.
- `DeploymentActions.tsx` (the snapshot choice is sent with the artifact's `apply`).
- `browser-tests/onboarding.spec.ts`.
- Backend PR #899 for the product state.

## Work planned for the PR

- Routes table: the blog routes, and the plan page's deploy and spend role.
- Architecture: production at `https://davdeploy.tech`; the real `check:contract` gate and how to extend it.
- API integration: the deployment, AWS connection, `role_update`, spend and blog endpoints.
- Testing: the deploy and spend coverage in Vitest and Playwright.
- README: what customers do with the client.

## Acceptance criteria

The docs match the routes, endpoints and tests in the code.

## Acceptance status

Met.

## Tests / validation performed

`npm ci`, `npm run verify` (176 tests, 60 operations validated, 0 vulnerabilities) and `npx playwright test` (19 passed, 1 skipped).

## Evidence files produced

`docs/test/test123.md`. No runtime evidence beyond the standard suite is needed, because the change is documentation only.

## Boundaries

Documentation only; no source change.

## Follow-up work

None.
