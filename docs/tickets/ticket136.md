# Ticket 136 — Coordinate eight paid-customer readiness releases

## Goal

Align frontend implementation and customer documentation to the eight shared paid-customer readiness releases. The API repository owns the canonical 58-task register, and this repository owns browser acceptance criteria.

## Current repo state

- Frontend main at start: dd09abc, with feature work merged through PR #135.
- The current browser has onboarding, customer plan and operations pages. Public messaging still says multi-cloud even though current hosted blueprints are AWS-only.
- API repository PR #954 contains the canonical task register and release mapping.

## Research and references

- AGENTS.md
- README.md
- API repository docs/PAID_CUSTOMER_READINESS.md
- API repository docs/CUSTOMER_BETA.md

## Planned work

- Align browser and public-documentation items to the shared release and task IDs.
- Verify each task against current frontend behavior and existing documentation before implementing it.
- Coordinate frontend acceptance evidence with backend releases 1–8.

## Acceptance criteria

- [x] Eight release names and their frontend task IDs align with backend PR #954.
- [ ] Browser task status reflects actual shipped behavior and linked API dependencies.
- [ ] Each frontend release has customer-facing acceptance evidence.
- [ ] Remaining releases are completed and their task status verified.

## Validation

Documentation bootstrap only. The repository's PR evidence workflow still requires a test evidence file for this pull request; it records the CI validation and its limits.

## Boundaries

The frontend does not authorize tenant access, select authoritative infrastructure, calculate authoritative prices, approve plans, access cloud secrets or execute infrastructure.

## Follow-up

Keep the shared task IDs stable across both repositories and update the roadmap as each release ships.
