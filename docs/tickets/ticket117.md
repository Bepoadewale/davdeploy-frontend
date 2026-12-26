# ticket117 — say when a custom domain is still attaching

PR: [#117](https://github.com/Bepoadewale/davdeploy-frontend/pull/117)

## Problem / goal

The backend now reports `ATTACHING` when the deployment names the hostname but it does not serve HTTPS with its certificate yet, such as after a failed deploy (davdeploy#857). The panel has no text for that stage.

## Current repo state

`CustomDomainPanel` knows `NONE`, `DEPLOY_TO_REQUEST_CERTIFICATE`, `AWAITING_DNS`, `READY_TO_ATTACH` and `ATTACHED`.

## Research / references used

- davdeploy#857 `custom_domain_stage`.

## Work planned for the PR

Add `ATTACHING`, with text that says the hostname does not serve HTTPS yet and what to do. It never shows the "served" text or the site link for this stage.

## Acceptance criteria

- `ATTACHING` shows its own text and does not claim the site is served.

## Acceptance status

Met.

## Tests / validation performed

`npm run verify`: 162 tests passed, and the remaining checks passed.

## Evidence files produced

None.

## Boundaries

Static UI only; no secrets.

## Follow-up work

None.
