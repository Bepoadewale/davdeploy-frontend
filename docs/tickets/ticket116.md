# ticket116 — choose an Amazon Bedrock model for a serverless API

PR: [#116](https://github.com/Bepoadewale/davdeploy-frontend/pull/116)

## Problem / goal

The backend can grant a serverless API's function permission to invoke one Amazon Nova model, with `model_access` (davdeploy#853). Customers need to choose it themselves.

## Current repo state

"Change requirements" has no model choice.

## Research / references used

- davdeploy#853: `model_access` accepts `us.amazon.nova-micro-v1:0`, `us.amazon.nova-lite-v1:0`, `us.amazon.nova-2-lite-v1:0` and `us.amazon.nova-pro-v1:0` for `aws-lambda-api` plans; "" removes it.

## Work planned for the PR

For serverless API plans only, add an "Amazon Bedrock model (optional)" select. It sends `model_access` only when the choice changes, and says that model use is billed per token outside the estimate.

## Acceptance criteria

- A serverless API plan can choose a model, and the choice is sent as `model_access`.
- Other plans show no model choice.

## Acceptance status

Met.

## Tests / validation performed

`npm run verify`: 161 tests passed, and the remaining checks passed.

## Evidence files produced

None.

## Boundaries

Static UI only; no secrets. The backend validates the model and the plan type.

## Follow-up work

None.
