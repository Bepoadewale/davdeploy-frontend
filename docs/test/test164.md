# test164: change what a connected app may do

Date: 2027-01-02
Execution type: unit and browser tests

## Commands executed

- `npm run verify`: passed.
- `npx playwright test -g "changing what an app|connected apps fit"`: 4 passed on desktop and phone sizes.

## Result

- Turning on deploying showed the warning. Saving showed progress. Nothing overflowed on a phone.

## Execution boundary

- Fixture answers only; no account or cloud resource was used.

## Known limitations

- A hosted change is tested after release.
