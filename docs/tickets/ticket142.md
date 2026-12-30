# ticket142 — Release 7: positioning, trust and customer documentation

PR: #142
Branch: `codex/paid-readiness-release-7`

## Problem / goal

Complete frontend Release 7 tasks F1, F11, F12, FD5–FD8 and FD11–FD13 from
[`docs/PAID_CUSTOMER_READINESS.md`](../PAID_CUSTOMER_READINESS.md), paired with backend BD2 in PR
#960. Customers need to know what DavDeploy does, which AWS and source boundaries apply, what the
pilot costs, how their data is handled, and where to get help before connecting accounts.

## Current repo state

- The homepage described deployments across any cloud although AWS is the implemented provider.
- Public pages covered the founder and product story but did not offer public security, privacy,
  pilot terms, pricing, disconnect, FAQ or support information.
- The app had no published fixed price or self-service checkout; the public site needed to say so
  rather than imply a checkout or a fixed-price subscription.

## Research / references used

- [`docs/PAID_CUSTOMER_READINESS.md`](../PAID_CUSTOMER_READINESS.md) — canonical release and task IDs.
- [`docs/CUSTOMER_TRUST_AND_PILOT.md`](../CUSTOMER_TRUST_AND_PILOT.md) — customer-facing source of
  truth for current service boundary and guided pilot expectations.
- Backend [`customer source and build boundaries`](https://github.com/Bepoadewale/davdeploy/blob/main/docs/customer-source-and-build-boundaries.md)
  and [`private GitHub source builds`](https://github.com/Bepoadewale/davdeploy/blob/main/docs/architecture/private-repository-builds.md)
  — implementation boundaries paired with PR #960.
- Existing `src/pages/HomePage.tsx`, public footer, Cognito/session docs and customer AWS connection
  guide — current UI and service behavior.

## Work planned for the PR

- Make the homepage state the AWS outcome and small-team audience, with a guided-pilot contact CTA
  and workspace sign-in kept separate.
- Add public security, privacy, pilot terms, pricing, disconnect, FAQ and support pages linked in
  the site footer.
- Explain pilot pricing by written quote, direct AWS billing, estimate limitations, source access,
  current data handling, operator-processed export/deletion requests and support boundaries.
- Add hosted UI contracts for page content, footer navigation, metadata and current AWS positioning.

## Acceptance criteria

| Task      | Acceptance criterion                                                                                                | Status                          |
| --------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| F1        | Homepage names AWS and the small-team outcome without claiming multi-cloud availability.                            | Hosted acceptance passed. |
| F11       | Public security and privacy information names real controls and does not imply certification or automatic deletion. | Hosted acceptance passed. |
| F12       | A guided-pilot contact path explains that DavDeploy pricing is quoted in writing and AWS is billed separately.      | Hosted acceptance passed. |
| FD5–FD8   | Security/ownership, privacy, pilot terms and pricing information are public and consistent with backend behavior.   | Hosted acceptance passed. |
| FD11–FD13 | Disconnect, FAQ and support expectations are accessible before account connection.                                  | Hosted acceptance passed. |

## Acceptance status

The user-facing implementation passed hosted browser and CI checks in run
[52658102383](https://github.com/Bepoadewale/davdeploy-frontend/actions/runs/52658102383). This
validates the preview build and browser checks; it does not claim production certification or live
customer usage.

## Tests / validation performed

- No local test or browser suite was run, following the project's hosted-verification workflow.
- GitHub Actions frontend verification, browser acceptance and PR-evidence checks are required.

## Evidence files produced

- [`docs/test/test142.md`](../test/test142.md) records the hosted candidate results.

## Boundaries

- No cloud resources, customer data, secrets or support requests are created by this PR.
- Public information does not claim a fixed DavDeploy subscription price, legal certification, a deletion SLA, automatic budget enforcement or a general support SLA.
- Paid-pilot contractual terms, scope and customer-specific data commitments are confirmed in writing before paid work begins.

## Follow-up work

- If pilot-specific pricing, retention, response-time or contractual commitments change, update the public pages and this guide in the same reviewed change.
