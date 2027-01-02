# ticket163: install CLI 1.0.1 and show how to list projects

PR: #163
Branch: cli-1-0-1

## Problem / goal

Most CLI commands need a project id. CLI 1.0.1 adds `davdeploy projects`; the page should install it and say so.

## Current repo state

The page installs 1.0.0 and does not say where a project id comes from.

## Research / references used

- Backend #1039.

## Work planned for the PR

- The 1.0.1 address, and a step that lists projects.

## Acceptance criteria

- The address on the page installs, and every command shown works.

## Acceptance status

Met once `cli-v1.0.1` is published, which happens before this merges.

## Tests / validation performed

- `npm run verify`.

## Evidence files produced

- docs/test/test163.md.

## Boundaries

Text only.

## Follow-up work

- None.
