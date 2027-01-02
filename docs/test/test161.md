# test161: browser test of the remaining progress controls

Date: 2027-01-02
Execution type: browser tests

## Commands executed

- `npm run verify`: passed.
- `CI=1 npx playwright test`: passed on desktop and phone sizes.

## Result

- Every listed control counted up during its wait.
- The steps of a new plan moved one bar forward to its last step without going back.

## Execution boundary

- Fixture answers only; no account or cloud resource was used.

## Known limitations

- A real authenticator code needs the owner's device.
