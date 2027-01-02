# Test 167: plain, short wording across the site

Date: 2027-01-02

Execution type: Local

## Commands executed

- `npm run verify`
- `npx playwright test`

## Result

- Unit tests: 269 passed.
- Browser tests: 98 passed, 2 skipped.
- Words in phrases of four or more words: 9,863 before, 7,446 after, legal pages and error messages included.
- Every page was photographed with sample data on desktop, and the public pages also on a phone.

## Execution boundary

Local build with sample data.

## Known limitations

Messages returned by the API are not part of this change.
