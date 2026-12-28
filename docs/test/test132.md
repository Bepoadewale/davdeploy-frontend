# test132: wait for the permission check job

## Commands executed

- `npm run verify`

## Result

Passed: format, lint, typecheck, 201 tests, contract, build and audit.

## Execution boundary

Unit tests of `checkPermissions` with a recorded API. The live check follows backend #938's deploy.

## Known limitations

- None.
