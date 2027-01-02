# test162: approve apps, and connect an AI app or the CLI

Date: 2027-01-02
Execution type: unit and browser tests

## Commands executed

- `npm run verify`: passed.
- `npx playwright test -g "connected apps|an app that asks"`: passed on desktop and phone sizes.

## Result

- An app's request survived signing in with its address unchanged, and returned to the app.
- Deploying stayed unticked when the app asked for it.

## Execution boundary

- Fixture answers only; no account or cloud resource was used.

## Known limitations

- A hosted approval is tested after release.
