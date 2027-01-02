# Ticket 167: plain, short wording across the site

PR: #167
Branch: plain-words

## Problem / goal

The public site and the workspace used slogans, internal jargon and repeated explanations. The goal is as few words as possible while keeping facts people need.

## Current repo state

Non-test source held 9,863 words in phrases of four or more words, legal pages included. Help listed only one supported application type.

## Research / references used

The visible text of every page, `docs/SUPPORTED_APPLICATIONS.md`, and the live uptime check settings.

## Work planned for the PR

- Plain page names in place of slogans, and no small labels that repeat the heading.
- Shorter Home, About, Team, Security, Pricing, FAQ, Support and Disconnect pages.
- Remove sections that repeat others.
- Shorter deployment, settings, connection and agent wording.
- Correct the supported application list in Help.

## Acceptance criteria

- Prices, limits, billing notes, deletion warnings and agent warnings stay.
- Privacy, Terms, Acceptable use and Subprocessors are unchanged.
- All tests pass.

## Acceptance status

Met.

## Tests / validation performed

See `docs/test/test167.md`.

## Evidence files produced

`docs/test/test167.md`

## Boundaries

Wording and the layout it needs. No API, permission or pricing change.

## Follow-up work

Lawyer review of the legal pages is still pending.
