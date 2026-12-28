# ticket135: deploy on push panel on the plan page

PR: #135
Branch: deploy-on-push-panel

## Problem / goal

Backend #944 adds deploy on push. The plan page should let an administrator turn it on, show the webhook to add in GitHub with its secret shown once, give or withdraw the standing approval, and list the latest pushes.

## Current repo state

- The plan page had no deploy-on-push control.

## Research / references used

- Backend `GET/PUT/DELETE /api/v1/projects/{id}/push-deploy` (backend #944).

## Work planned for the PR

- `PushDeployPanel` beside the spend limit: payload URL, content type, the one-time secret, the standing-approval checkbox, a new secret, turn off, and the last pushes with their state and reason.
- `PushDeploySetting` and `PushDeployment` contract types.

## Acceptance criteria

- Only an administrator sees the controls.
- The secret appears once and stays on screen while the approval changes.
- A project outside GitHub says it cannot deploy on push.

## Acceptance status

Met in tests.

## Tests / validation performed

- `npm run verify`: passed.

## Evidence files produced

- `src/pages/PushDeployPanel.test.tsx`
- `docs/test/test135.md`

## Boundaries

- Mocked API responses only.

## Follow-up work

- None.
