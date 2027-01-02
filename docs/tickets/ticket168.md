# Ticket 168: remove the last slogan and badge

PR: #168
Branch: plain-title

## Problem / goal

The browser tab and link previews still used the old slogan, and GitHub cards showed an "Executed read only" badge that never changed.

## Current repo state

Both were missed in ticket 167 because one is in `index.html` and the other comes from the API.

## Research / references used

The live site, and the API's `integrations.py`, where the badge value is a constant.

## Work planned for the PR

Plain title and description, and no badge.

## Acceptance criteria

The tab title matches the home page heading, the badge is gone and all tests pass.

## Acceptance status

Met.

## Tests / validation performed

See `docs/test/test168.md`.

## Evidence files produced

`docs/test/test168.md`

## Boundaries

Wording only.

## Follow-up work

None.
