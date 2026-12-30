# Ticket 137 — Release 2 private repositories and compatibility

PR: #137
Branch: codex/paid-readiness-release-2

## Problem / goal

Customers need clear repository compatibility feedback before DavDeploy reads AWS inventory or creates a plan, plus usable instructions for private GitHub access and currently supported layouts.

## Current repo state

- Frontend main includes paid-readiness roadmap PR #136 and merged Release 7/8 changes.
- Release 2 frontend tasks are F3, F4, FD3 and FD4. Private repository selection already exists in the connected-repositories flow; this PR adds compatibility feedback and customer guides.
- Paired backend PR #956 implements the compatibility response and private-source build path.

## Research / references used

- `AGENTS.md`
- `docs/PAID_CUSTOMER_READINESS.md`
- Backend `docs/PAID_CUSTOMER_READINESS.md`
- Backend `docs/architecture/private-repository-builds.md`

## Work planned for the PR

- Present supported-layout feedback before AWS inventory and plan-generation calls.
- Keep unsupported-layout guidance tied to the API's compatibility response.
- Document connecting private repositories and the current supported application layouts.
- Extend browser workflow coverage for supported and unsupported repository responses.
- Keep detected supported paths visible while later planning progress updates run.

## Acceptance criteria

- [x] Unsupported repositories receive actionable guidance before AWS inventory and intent requests.
- [x] Supported layouts remain visible during later planning progress.
- [x] Private GitHub and supported-layout guides are added.
- [x] Frontend CI passed on evidence head `36b3cde` in run `52605069957`; current-main rebase requires fresh hosted checks.
- [ ] Hosted browser journey confirms authorized private selection through successful artifact build.

## Acceptance status

- Implementation and customer documentation are in PR #137; prior checks passed in run `52605069957`. Current-main rebase checks and hosted private-source acceptance are pending.
- Private source selection existed before this PR and is reused, not re-certified here.

## Tests / validation performed

- No local test suite was run, following the owner's CI-first instruction for this project. Updated GitHub Actions checks are pending.
- Hosted private-repository browser-to-build behavior remains unverified.

## Evidence files produced

- `docs/PRIVATE_GITHUB.md`
- `docs/SUPPORTED_APPLICATIONS.md`
- `docs/test/test137.md`

## Boundaries

The browser displays API compatibility results. It does not authorize repository access, choose infrastructure, calculate authoritative costs or execute AWS changes.

## Follow-up work

Run current-head frontend CI and coordinate hosted acceptance with backend PR #956.
