# ticket119 - connect an AWS account with one stack

PR: [#119](https://github.com/Bepoadewale/davdeploy-frontend/pull/119)

## Problem / goal

Connecting an AWS account took three CloudFormation stacks, created one after
another, each followed by a verification: discovery, then the plan-only role,
then the deploy role. A customer who wants plans almost always wants DavDeploy
to deploy them, so the customer should create one stack.

## Current repo state

"Connect account" requested `access_mode: discovery`. The plan-only role and
the deploy role were later buttons on the connection card.

## Research / references used

- Backend `access_mode: connect` (Bepoadewale/davdeploy#884): one stack nests
  the reviewed discovery, plan-only and deploy role templates.
- Backend `verify_aws_connection` verifies the discovery and plan roles in one call.

## Work planned for the PR

- "Plan and deploy" is the default access option. It requests `connect` with
  the deploy-role acknowledgement, which the customer must tick first.
- Read-only access and attaching an existing role remain available.
- The card shows "Verify setup" while both roles wait for verification.
- A verified one-stack connection (`mode: byoc_one_stack`) says its deploy role
  is installed, and offers no separate deploy-role link (backend #885).

## Acceptance criteria

- [x] Connect stays disabled until the acknowledgement is ticked.
- [x] The request sends `access_mode: connect` and `acknowledge_nova_apply_role_setup: true`.
- [x] Administrator access is still never offered.
- [x] A one-stack connection shows its deploy role as installed.

## Acceptance status

Met. Merge after the backend change is deployed.

## Tests / validation performed

- `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` (164 passed).
- Browser acceptance test updated for the new options.

## Evidence files produced

- `docs/test/test119.md`

## Boundaries

- The browser still never handles provider credentials or the ExternalId.

## Follow-up work

- Offer one-stack updates (a new role version) from the connection card.
