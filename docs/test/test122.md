# test122 - spend alerts from the one customer stack

## Commands executed

- `npm run verify`
- `npx playwright test`

## Result

- Unit tests pass, including "names the one stack update an earlier deploy role stack needs", which covers the parent stack, its template and the `ApplyTemplateUrl` parameter, and the absence of a second-stack button.
- The existing deploy page role-update test still passes with the shared component.

## Execution boundary

All API calls are mocked.

## Known limitations

None.
