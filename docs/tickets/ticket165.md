# ticket165: borders, alignment and one consistent design

PR: #165
Branch: site-layout

## Problem / goal

The owner reported fields without borders and words that do not line up, and asked for the whole site to look finished.

## Current repo state

- One rule in `public-v3.css` styled workspace forms with a colour that exists only on public pages, so the browser dropped every field border on New plan and Write a post.
- Labels stretched to their row, so fields beside each other sat at different heights.
- Three colour variables were used but never defined, and an older blue palette still showed on some pages.

## Research / references used

- Photos and measurements of 11 workspace pages and 17 public pages at four screen sizes.

## Work planned for the PR

- Correct those rules and use one palette.
- Add `refine.css`, loaded last: one set of sizes for fields, text, buttons, cards and page width.
- Show prices as cards, group the footer links, and use readable names in Activity and Plan history.
- Make the brand picture's play button clickable; its title layer covered it.

## Acceptance criteria

- Every field has a border and fields in one row line up.
- No page scrolls sideways on a phone.
- Prices, limits and links are unchanged.

## Acceptance status

Met with fixture answers at 390, 820, laptop and 1470 pixel widths.

## Tests / validation performed

- `npm run verify` and all browser tests.
- The new layout test fails on the old styles and passes on the new ones.

## Evidence files produced

- docs/test/test165.md.

## Boundaries

No change to the API, permissions, prices or sign-in steps.

## Follow-up work

- None.
