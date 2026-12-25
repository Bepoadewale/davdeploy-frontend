# ticket104 — change member roles, revoke a new credential, and follow AWS verification to its result

PR: [#104](https://github.com/Bepoadewale/davdeploy-frontend/pull/104)
Branch: `feat/workspace-management-gaps`

## Problem / goal

A comparison of every backend route with the routes this client calls found
three customer-facing backend capabilities with no UI:

- `PATCH /api/v1/workspace/members/{subject}`: an administrator changes a
  member's role (the backend refuses a change to one's own role).
- `DELETE /api/v1/api-credentials/{credential_id}`: revoke an API credential.
- `GET /api/v1/cloud-connections/{id}/aws-verification-jobs/{job_id}`: the
  result of a queued AWS verification. The page said "queued; refresh
  shortly", and never reported a failure.

## Current repo state

`main` at `360830d` (PR #103). Settings lists members as badges and shows a
newly created credential once, with no way to revoke it. Connections
verification returns after queuing.

## Research / references used

- Backend `main.py` handlers and `service.change_workspace_member_role`,
  `revoke_api_credential`, `cloud_discovery_job` (job states `QUEUED`,
  `RUNNING`, `SUCCEEDED`, `FAILED` with a bounded `error`).
- `create_api_credential` returns `id`, `name` and the one-time `token`.

## Work planned for the PR

- Settings: an administrator gets a role selector for every other member.
- Settings: credentials created in this session can be revoked; revoking
  clears the shown secret.
- Connections: verification polls the job (up to about 30 seconds) and
  reports success, failure with the provider's message, or that it is still
  running.

## Acceptance criteria

- [x] An administrator can change another member's role; their own role is not editable.
- [x] A credential created in this session can be revoked, and its secret is cleared.
- [x] A failed verification shows its error instead of "queued".
- [x] A successful verification is reported without a manual refresh.
- [x] `npm run verify` and browser acceptance pass.

## Acceptance status

All criteria met.

## Tests / validation performed

- `workflows.test.tsx`: role change (PATCH body) and credential revoke (DELETE).
- `connectedRoutes.test.tsx`: verification failure is reported; the
  plan-only role verification now polls to `SUCCEEDED`.
- `npm run verify`: 23 files, 125 tests, all static, contract and build
  checks, 0 production vulnerabilities. `npm run test:browser`: 15 passed, 1
  project-guarded skip.

## Evidence files produced

- `docs/test/test104.md`.

## Boundaries

- The backend authorizes each change. The client never edits its own role.
- The backend has no endpoint that lists API credentials, so only
  credentials created in this browser session can be revoked here.
- Routes left without UI on purpose: GitHub webhooks, Terraform state,
  runner reconciliation and evidence routes (system or operator only); the
  App Runner pilot and local dry-run routes (removed from customer pages in
  #102); billing (removed in #102); inventory snapshot recording (written by
  the discovery worker or CLI, not the browser).

## Follow-up work

- Backend: list a member's API credentials, so older ones can be revoked here.
