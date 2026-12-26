# ticket115 — a static website's own domain, with the DNS records to add

PR: [#115](https://github.com/Bepoadewale/davdeploy-frontend/pull/115)

## Problem / goal

The backend can now serve a static website at the customer's own hostname (davdeploy#850, #851). Customers need to name the hostname and see the two DNS records to add at their provider, with whether public DNS already answers each, without asking DavDeploy staff.

## Current repo state

`ConstraintRevision` edits budget, availability, classification and public access only. The plan page shows nothing about a custom domain.

## Research / references used

- davdeploy#850: the `custom_domain` constraint, and `GET /api/v1/customer-plan-revisions/{id}/custom-domain` with stages `NONE`, `DEPLOY_TO_REQUEST_CERTIFICATE`, `AWAITING_DNS`, `READY_TO_ATTACH` and `ATTACHED`, plus `records` (each with `published`).
- davdeploy#851: the next plan after the validation record resolves attaches the hostname.

## Work planned for the PR

- For the static website profile only, add an optional "Custom domain" field to "Change requirements". It refuses URLs and paths, and sends `custom_domain` only when it changes (an empty value removes it).
- `CustomDomainPanel` on approved static plans that name a hostname shows the stage in plain words, each record with its purpose and whether public DNS answers it, and a "Check DNS again" button. Once attached, it links to the site.

## Acceptance criteria

- The field appears only for static websites and sends a normalized hostname.
- The panel lists the records and labels each as found or not yet found in public DNS.

## Acceptance status

Met.

## Tests / validation performed

`npm run verify`: 159 tests passed, and the format, lint, typecheck, contract, public-env, build, static, SPA and audit checks passed.

## Evidence files produced

None.

## Boundaries

Static UI only; no secrets. DavDeploy never edits DNS: the panel shows records for the customer to add, and the backend checks them.

## Follow-up work

None.
