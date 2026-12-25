# Browser session refresh verification

## Commands executed

- `npm run test:browser` in PR CI run [51774063031](https://github.com/Bepoadewale/davdeploy-frontend/actions/runs/51774063031) — passed.
- `npm run verify` in that run stopped at the Prettier check for `functions/api/v1/[[path]].test.ts`; formatting was corrected, and the clean rerun is pending.
- `npm run check:pr-evidence` in that run found ticket headings that did not match the repository contract; the ticket now uses the required headings, and the rerun is pending.
- `git diff --check` — passed for the implementation commits.

## Result

Pending the new PR CI run. The first browser-acceptance job passed; the complete verification gate has not passed yet.

## Execution boundary

Automated browser tests use mocked authentication/API responses. The PR's Cloudflare Pages preview deployment succeeded, but an authenticated production browser refresh has not yet been verified. No infrastructure apply or customer workload execution is part of this change.

## Known limitations

The 30-day duration is checked against the live Cognito refresh-token setting and the refresh-cookie Max-Age. A real elapsed 30-day wait is not part of release verification; the 15-minute refresh path is exercised directly.
