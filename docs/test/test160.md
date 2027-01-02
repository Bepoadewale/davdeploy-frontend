# test160: progress on sign-out, and a browser test of every wait

Date: 2027-01-02
Execution type: unit and browser tests

## Commands executed

- `npm run verify`: passed.
- `npx playwright test --repeat-each=2`: passed on desktop and phone sizes.

## Result

- Authenticator code with a 6-second workspace answer: one rising percentage from the code to the workspace, with no frame without a bar.
- Sign-out, settings, connections, plan decisions, panels, deployment actions and publishing: the pressed button counted up alone and became usable again.

## Execution boundary

- Fixture answers only.

## Known limitations

- Buttons not pressed by a browser test (attach or connect an account, one-stack move, rollback, plan recovery, workspace deletion) use the same component.
