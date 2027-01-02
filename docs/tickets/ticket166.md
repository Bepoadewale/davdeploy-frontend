# ticket166: side menu height and the hero's pause button

PR: #166
Branch: menu-and-hero

## Problem / goal

The live check of #165 showed three leftovers at a 745 pixel window height.

## Current repo state

- "Visit public site" and "Sign out" were below the edge of the side menu.
- A dark shade covered the home page picture's pause button.
- The GitHub connection state showed in capitals.

## Research / references used

- The live site in Chrome after #165.

## Work planned for the PR

- Tighter menu spacing in windows up to 860 pixels high.
- Put the shade under the button, and give the button its own row on phones.
- Show the state in lower case, and keep the small orange dot level with its text.

## Acceptance criteria

- The whole menu fits a 1470 by 745 window.
- The button is readable and covers nothing on a phone.

## Acceptance status

Met with fixture answers.

## Tests / validation performed

- `npm run verify` and all browser tests, including a new one for the menu.

## Evidence files produced

- docs/test/test166.md.

## Boundaries

Appearance only.

## Follow-up work

- None.
