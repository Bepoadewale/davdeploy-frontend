# ticket140 — Release 5: onboarding and deployment experience

PR: #140
Branch: `codex/paid-readiness-release-5`

## Problem / goal

Complete frontend Release 5 tasks F2, F5, F7, F8, F17 and FD1, FD2, FD9, FD10 from
[`docs/PAID_CUSTOMER_READINESS.md`](../PAID_CUSTOMER_READINESS.md). Keep first-time setup, plan
approval, deployment progress, failure recovery, accessibility/browser coverage and customer
guides in one coordinated release.

## Current repo state

- The repository already has onboarding, plan review and deployment pages, customer-facing docs,
  browser acceptance and accessibility checks. This PR must close the gaps in those journeys rather
  than duplicate them.
- Full frontend CI is the verification source; no local test suite is run for this release.
- AWS provisioning and hosted workload execution are not required for the frontend contracts in
  this release.

## Research / references used

- [`docs/PAID_CUSTOMER_READINESS.md`](../PAID_CUSTOMER_READINESS.md) — Release 5 task definitions.
- [`docs/API_INTEGRATION.md`](../API_INTEGRATION.md) — supported frontend API contracts.
- Existing `src/pages`, `src/auth`, `src/api`, `docs/GETTING_STARTED.md`, AWS connection and
  deployment guides, and browser/accessibility workflows in `.github/workflows/`.
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/) — accessibility reference for keyboard and assistive
  technology checks.

## Work planned for the PR

- The workspace now keeps a first-plan guide visible until a plan exists, including when an AWS
  connection or project already exists. The AWS-ready label is derived only from `VERIFIED` backend
  state and clarifies that plan and deploy roles are checked separately.
- The first-plan copy separates proposal, exact-plan approval and deployment; the guide links to
  account setup and in-app help.
- Help content explains plan-specific permission denial, scoped role updates and safe next actions.
- Added customer guides for first setup, AWS connection, deploy/update/recovery and troubleshooting.
- Browser acceptance now covers first-run navigation, backend-derived connection state, keyboard
  activation, automated WCAG 2.2 AA checks and the existing desktop/mobile projects.

## Acceptance criteria

| Task     | Acceptance criterion                                                                                        | Status                                                                                                                                              |
| -------- | ----------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| F2       | A first-time customer can complete account, repository and AWS setup with clear prerequisites and recovery. | Implemented; backend-driven first-plan checklist and browser flow added; CI pending.                                                                |
| F5       | Plan changes, price evidence, exclusions and exact approval are clear before approval.                      | Current plan review remains immutable and exact-plan scoped; onboarding and help now explain estimate vs. bill and approval vs. deploy; CI pending. |
| F7       | Deployment progress and next actions match backend state without implying success early.                    | Existing run-state UI is documented with recorded progress and health evidence; CI pending.                                                         |
| F8       | Common setup, plan and deployment failures explain safe next steps.                                         | Help and troubleshooting explain permission, setup, retry and recovery paths; CI pending.                                                           |
| F17      | Core journeys pass keyboard, automated accessibility, mobile and supported-browser checks.                  | Added keyboard, axe WCAG 2.2 AA and mobile browser assertions; CI pending.                                                                          |
| FD1/FD2  | Getting started and AWS connection guides match the current first-run journey.                              | Drafted customer guides and linked them from in-app help; CI pending.                                                                               |
| FD9/FD10 | Deploy/update/rollback and troubleshooting guides match current UI and API behavior.                        | Drafted guides; explicitly documents that one-click rollback is unavailable and requires a new reviewed plan; CI pending.                           |

## Acceptance status

Implementation is in the candidate; no acceptance claim is made until hosted frontend CI and browser
checks pass. A live AWS deployment walkthrough is outside this frontend release and remains a
separate hosted-certification gate.

## Tests / validation performed

- No local tests or browser suites were run.
- Full frontend GitHub Actions verification and browser acceptance are required after the candidate
  is ready.

## Evidence files produced

- [`docs/test/test140.md`](../test/test140.md) — CI and browser evidence; to be completed with the
  candidate run.

## Boundaries

- No customer AWS resources are created or changed by these frontend tasks.
- The UI must not claim an apply, health check, rollback or teardown succeeded without matching
  backend evidence.
- Do not publish temporary demo tunnel URLs in the repository.

## Follow-up work

- Keep Release 5 in one PR and update the ticket/evidence after the candidate passes CI.
- Hosted certification of unrelated Release 1/4 gates remains tracked in their own evidence.
