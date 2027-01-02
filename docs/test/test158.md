# test158: show 0-100% progress on every wait

Date: 2027-01-02
Execution type: unit tests and production build

## Commands executed

- `npm run verify`: format, lint, typecheck, test, contract, public-env, build, static, spa and audit passed.

## Result

- The estimate always moves forward and stops at 99% until the response arrives.
- The authenticator code shows progress until the workspace answers, and the percentage carries over to the page load.
- Only the pressed button fills; the others are disabled.
- A running deployment counts from its own start time.

## Execution boundary

- Mocked API; no hosted resource was created or changed.

## Known limitations

- Two blog tests gave the page a new API client on every render, which the real app never does; they now use one.
- The live pages are checked after the deploy.
