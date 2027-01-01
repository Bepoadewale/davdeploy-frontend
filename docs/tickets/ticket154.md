# ticket154: update five frontend dependencies

PR: #154
Branch: deps-jan-2027

## Problem / goal

After Dependabot updates were turned on, it opened #145 (cross-spawn), #147 (vite) and #148 (minimatch, eslint, typescript-eslint). Each failed only the pr-evidence check, because Dependabot cannot write the ticket and test files the repository requires.

## Current repo state

- vite 8.3.5, eslint 10.13.0, typescript-eslint 8.41.0, cross-spawn 7.0.6.

## Research / references used

- The Dependabot PRs #145, #147 and #148, and their release notes.

## Work planned for the PR

- vite ^8.4.6, eslint ^10.17.0 and typescript-eslint ^8.79.0 in package.json; cross-spawn 7.1.2 and minimatch in the lockfile.
- Close #145, #147 and #148 as superseded.

## Acceptance criteria

- `npm run verify` passes, with 0 audit findings.

## Acceptance status

Met.

## Tests / validation performed

- `npm ci` followed by `npm run verify`: format, lint, typecheck, test, contract, public-env, build, static, spa and audit all pass; 0 vulnerabilities.

## Evidence files produced

- docs/test/test154.md.

## Boundaries

- Development and build tooling only; no application code changes.

## Follow-up work

- None.
