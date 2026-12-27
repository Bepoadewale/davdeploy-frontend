# ticket120: a database teardown keeps or discards its final snapshot

PR: #120
Branch: feat/teardown-snapshot-choice

## Problem / goal

A teardown of a deployment with a PostgreSQL database leaves an Aurora final
snapshot in the customer's AWS account, billed until deleted, and the page
never said so. Customers tearing down test data also could not choose to skip
it.

## Current repo state

`PlanReview` starts an approved teardown with "Tear down now" and sends only the
manifest digest. A verified teardown says "Nothing from this revision remains"
and nothing about a kept snapshot.

## Research / references used

- Backend davdeploy #890: `database_final_snapshot: RETAIN | DISCARD` on
  `POST /generated-plan-artifacts/{id}/apply`,
  `database_final_snapshot_choice` on the artifact, and `database_snapshots` on
  each apply run.
- The cross-account certification left snapshot
  `davdeploy-793299cdaef585050a65-final-75990aa8869f` unreported.

## Work planned for the PR

- When the API offers the choice, an approved teardown shows "Database backup"
  with two options. "Keep a final snapshot" is selected by default. Choosing
  "Delete the database without a snapshot" sends `DISCARD`, changes the button
  to "Tear down and delete the data", and uses its own idempotency key.
- A verified teardown names each kept snapshot (region, the fact that it is
  billed, where to restore it, and the delete command), or confirms one was
  discarded.
- Sync contracts/openapi-v1.json from the backend.

## Acceptance criteria

- No choice is shown, and nothing extra is sent, for a teardown without a database.
- The default keeps the snapshot. Discarding takes an explicit choice.
- A kept snapshot is named, with its cost and how to delete it.

## Acceptance status

Met: unit and browser tests below.

## Tests / validation performed

See docs/test/test120.md.

## Evidence files produced

Desktop and mobile screenshots, captured during review (not committed).

## Boundaries

The UI only sends the choice; the backend decides and enforces it.

## Follow-up work

None.
