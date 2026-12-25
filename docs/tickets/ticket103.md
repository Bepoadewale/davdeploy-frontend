# ticket103 — plan, check permissions, approve, deploy and tear down from the approved plan page

PR: [#103](https://github.com/Bepoadewale/davdeploy-frontend/pull/103)
Branch: `feat/deploy-and-teardown-actions`

## Problem / goal

The backend runs the whole hosted lifecycle for supported workloads (backend
PRs #769–#780): a Terraform plan for an approved revision, a permission
preflight of the customer's deploy role, exact-plan approval, apply with
health checks, and a teardown plan whose apply ends with verified deletion.
After PR #102 the plan page shows that status but offers none of the actions,
and the connections page cannot set up the deploy role. A customer could only
deploy or tear down through the API.

## Current repo state

- `main` at `120f174` (PR #102): read-only lifecycle tracker using the
  backend's current states and `plan_mode`.
- The API contract snapshot already lists every lifecycle operation and the
  contract check requires them.

## Research / references used

- Backend routes and rules in `apps/api/src/davdeploy/main.py` and
  `service.py`: `POST /customer-plan-revisions/{id}/generated-plan-runs`
  (`content_digest`, `mode`, `Idempotency-Key`; plan creator or administrator),
  `POST /generated-plan-runs/{id}/retry` (`Idempotency-Key`),
  `GET /generated-plan-artifacts/{id}`, `POST …/permission-preflight`,
  `POST …/approve` and `POST …/apply` (administrator; `manifest_sha256`;
  apply needs `Idempotency-Key`), `POST /generated-plan-apply-runs/{id}/retry-dispatch`
  (administrator; only for dispatches that recorded no build).
- Approval blockers: `DURABLE_REMOTE_STATE_UNAVAILABLE`,
  `PLANNING_BOUNDARY_BLOCKED`, `COST_EVIDENCE_INCOMPLETE`,
  `EXECUTION_WORKSPACE_UNAVAILABLE`, `PLAN_EXPIRED`, `ALREADY_APPROVED`,
  `PERMISSION_PREFLIGHT_REQUIRED`, `ROLE_UPDATE_REQUIRED`,
  `PERMISSION_PREFLIGHT_FAILED`.
- Deploy-role setup: `aws-quick-create` with `access_mode: nova-apply` and
  `acknowledge_nova_apply_role_setup: true`; backend PR #780 adds the
  `apply_role_setup_available` display hint.
- Real artifact, plan-run and apply-run responses read from the hosted API
  (read-only) to shape the types.

## Work planned for the PR

- `DeploymentActions` on an approved revision: create a deployment plan;
  refresh while a plan or operation runs; retry a failed plan; show the plan
  (changes, target, cost, review notes, permission preflight with every
  missing permission and the one role-stack update); check permissions;
  approve the exact manifest; deploy or tear down the approved plan once
  (idempotency key bound to the artifact); plan a teardown of a deployment;
  retry a dispatch that never started; send anything else to support.
- Connections: "Set up or update deploy role" for administrators, after an
  explicit review acknowledgement; show `PROFILE_VERIFIED` plan roles as
  verified.
- Help and About copy describe what can be deployed today.

## Acceptance criteria

- [x] An approved revision with no plan offers "Create deployment plan" for its exact digest.
- [x] A ready plan shows its changes, target, cost and review notes.
- [x] Permission gaps are listed in full with the role stack to update, and approval is not offered until they are closed.
- [x] Only administrators are offered approval, deploy, tear-down and retry-dispatch; others see who must act.
- [x] Deploy and tear-down send the approved manifest digest with an idempotency key bound to the artifact.
- [x] A healthy or unhealthy deployment offers "Plan teardown"; a verified teardown offers nothing further.
- [x] A dispatch that recorded no build can be retried; an uncertain build outcome goes to support.
- [x] The page refreshes on its own while a plan or operation runs.
- [x] The deploy-role setup requires an acknowledgement and sends `nova-apply`.
- [x] `npm run verify` and browser acceptance pass.

## Acceptance status

All criteria met; see validation.

## Tests / validation performed

- `src/pages/DeploymentActions.test.tsx`: 12 tests covering each action and state above.
- `src/pages/connectedRoutes.test.tsx`: deploy-role setup with acknowledgement.
- `browser-tests/onboarding.spec.ts`: an administrator approves, deploys and
  plans a teardown (desktop and mobile).
- `npm run verify`: 23 files, 123 tests; formatting, lint, typecheck,
  contract (47 operations), build, static/SPA checks, 0 production
  vulnerabilities. `npm run test:browser`: 15 passed, 1 project-guarded skip.

## Evidence files produced

- `docs/test/test103.md`.

## Boundaries

- The browser only offers actions; the backend authorizes each one and repeats
  every check (digest, approval, preflight, role, feature gates).
- No new API, credential or secret handling. Nothing here changes AWS
  resources by itself; each change still needs an approved plan.
- Deploying again after a verified teardown needs a new plan revision: the
  backend returns the earlier apply-mode plan for the same revision.

## Follow-up work

- Backend: let a revision be deployed again after a verified teardown.
- Reconciliation tools for operators (runs left in `RECONCILIATION_REQUIRED`).
