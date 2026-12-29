# Ticket 136 — Coordinate eight paid-customer readiness releases

## Problem / goal

Consolidate the frontend readiness work into the same eight releases as the API repository, so browser behavior, tests, and customer documentation ship together.

## Current repo state

- Frontend `main` at start: `dd09abc`, with merged work through PR #135.
- The browser already has onboarding, plan, and operations pages. Several readiness tasks still need implementation or live evidence.
- Backend PR #954 contains the canonical 58-task register and release mapping.

## Research / references used

- `AGENTS.md`
- `README.md`
- Backend `docs/PAID_CUSTOMER_READINESS.md`
- Backend `docs/CUSTOMER_BETA.md`

## Work planned for the PR

- Align frontend tasks and documentation work to the eight shared releases and stable task IDs.
- Implement Release 1 permission-gap details and safe repair guidance in the plan review.
- Verify each task against current behavior before marking it complete.
- Coordinate browser acceptance evidence with backend releases 1–8.

## Acceptance criteria

- The eight release names and all frontend task IDs match the backend register.
- Permission denials show the exact actions and resources plus a safe customer repair instruction.
- Every frontend task appears exactly once in the canonical register.
- Future implementation work remains explicitly unverified until its acceptance evidence exists.

## Acceptance status

- [x] Eight release names and frontend task IDs aligned with backend PR #954.
- [ ] Release 1 permission-gap rendering passes frontend verification.
- [x] Remaining browser behavior and customer documentation are marked as work to complete, not as shipped.
- [ ] The 58-task program is complete; this is the first roadmap PR, not completion evidence.

## Tests / validation performed

- Remote GitHub Actions runs are the validation source for this docs-only PR.
- The first run found the required test-evidence file missing; it was added.
- The second run found ticket headings did not match repository requirements; corrected.
- The current run passed formatting, lint, typecheck, browser acceptance and PR evidence. Its frontend suite found one older assertion that expected the previous permission message; the assertion now matches the new role-update wording. A fresh run is pending.

## Evidence files produced

- `docs/PAID_CUSTOMER_READINESS.md`
- `docs/tickets/ticket136.md`
- `docs/test/test136.md`

## Boundaries

This PR documents readiness work. It does not change runtime behavior or claim that any customer journey is live-certified.

## Follow-up work

Implement the coordinated releases, update task status only when code or customer-facing evidence proves completion, and close this umbrella work only after all 58 tasks are verified.
