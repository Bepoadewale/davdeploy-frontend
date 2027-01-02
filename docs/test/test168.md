# Test 168: remove the last slogan and badge

Date: 2027-01-02

Execution type: Local

## Commands executed

- `npm run verify`
- `npx playwright test`

## Result

- Unit tests: 269 passed.
- Browser tests: 98 passed, 2 skipped.

## Execution boundary

Local build with sample data.

## Known limitations

Link previews already stored by other sites keep the old text until they refresh.
