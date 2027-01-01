# ticket150: redirect www.davdeploy.tech to the canonical origin

## Problem / goal

`www.davdeploy.tech` did not resolve, so visitors who typed it got an error.

## Current repo state

- The Pages project served only `davdeploy.tech` and `davdeploy-frontend.pages.dev`.

## Research / references used

- The zone's API token cannot create page rules or redirect rules, but can add a Pages custom domain.
- Sign-in callbacks, cookies and CORS are bound to `https://davdeploy.tech`, so www must redirect rather than serve the app.

## Work planned for the PR

- A proxied `www` DNS record and a `www.davdeploy.tech` Pages custom domain (done outside the repo, through the Cloudflare API).
- `functions/_middleware.ts`: a 301 from www to `https://davdeploy.tech`, keeping the path and query.

## Acceptance criteria

- `https://www.davdeploy.tech/<path>?<query>` answers 301 to `https://davdeploy.tech/<path>?<query>`.
- The canonical and preview hosts are served unchanged.

## Acceptance status

Met in tests; the live check follows the Pages deploy.

## Tests / validation performed

- functions/_middleware.test.ts (2 cases). `npm run verify` passed.

## Evidence files produced

- docs/test/test150.md.

## Boundaries

- Host redirect only.

## Follow-up work

None.
