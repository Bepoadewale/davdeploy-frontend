# Browser session refresh verification

## Test cycle

Pending implementation. The release cycle will use a clean dependency install followed by the repository's complete `npm run verify` checks. Focused Pages Function tests will verify the encoded refresh-token round trip, silent token refresh, and separate ID/refresh cookie lifetimes.

## Result

Pending.

## Execution boundary

Automated tests use mocked Cognito and API responses. Production confirmation will use a browser sign-in and the same-origin session proxy; no infrastructure apply or customer workload execution is part of this change.

## Known limitations

The 30-day duration is verified from Cognito's configured refresh-token validity and the cookie Max-Age contract. A real elapsed 30-day browser test is not available during the release; the 15-minute silent refresh is exercised directly.
