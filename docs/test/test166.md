# test166: side menu height and the hero's pause button

Date: 2027-01-02
Execution type: unit tests, browser tests and visual review

## Commands executed

- `npx playwright test`: 98 passed, 2 skipped. The orange dot was adjusted after this run.
- `npm run verify`: passed after the last change.

## Result

- Sign out is fully visible at 1470 by 745. The pause button is readable and clear of the cards at 1470, 390 and 320 pixel widths.

## Execution boundary

- Fixture answers only; no account or cloud resource was used.

## Known limitations

- Checked in Chromium only.
