# test133: document the permission check job and require its status endpoint

## Commands executed

- `npm run check:contract`
- `npm run verify`

## Result

Passed. The contract check validated 72 operations, including `GET …/permission-preflight`.

## Execution boundary

Static contract check against the backend's OpenAPI snapshot.

## Known limitations

- None.
