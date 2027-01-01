# ticket149: update four frontend dev dependencies

## Problem / goal

Five Dependabot PRs from October 2026 (#82–#86) were open and all failing the PR-evidence check; two also failed verify.

## Current repo state

- main verify passes on the old versions.

## Research / references used

- Each bump tested alone against `npm run verify` on current main.
- #83 (TypeScript 7.0.2): `typescript-eslint does not support TS 7.0`, so lint cannot run. Not taken.
- #84 (jsdom 31): one test failed because jsdom 31 no longer computes the browser's default bold for `<strong>`.

## Work planned for the PR

- @vitejs/plugin-react 5.2.0 → 6.2.1, globals 16.5.0 → 17.13.0, @testing-library/jest-dom 6.9.1 → 7.0.1, jsdom 26.1.0 → 31.0.0.
- BlogManagePage.test.tsx checks that the bold preview is a `<strong>` element instead of its computed style.

## Acceptance criteria

- `npm run verify` passes with the four updates.

## Acceptance status

Met.

## Tests / validation performed

- `npm run verify`: format, lint, typecheck, 230 tests, contract, public env, build, static and SPA checks, audit. All passed.

## Evidence files produced

- docs/test/test149.md.

## Boundaries

- Dev dependencies and one test only. No runtime code changes.

## Follow-up work

- TypeScript 7 once typescript-eslint supports it.
