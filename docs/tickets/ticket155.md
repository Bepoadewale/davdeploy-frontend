# ticket155: faster pages, visible headline, full sitemap and security.txt

PR: #155
Branch: faster-pages-sitemap

## Problem / goal

Settings took over 5 seconds to load, History could use up the API's capacity, the homepage headline was hidden, the sitemap listed 3 pages, and there was no security.txt.

## Current repo state

- Settings made six API calls one after another; Connections, New plan and blog posts made two.
- History requested three lists for every project at once.
- The homepage h1 had a screen-reader-only class.

## Research / references used

- API Gateway logs for 2026-12-28: 151 of 152 failed (503) requests were the History page's three calls, in one hour.
- RFC 9116 for security.txt.

## Work planned for the PR

- Run independent page requests together.
- History loads 10 projects at a time, three projects at once, with "Show more projects".
- Show the h1. Generate the sitemap at the edge from the public pages and published posts.
- Publish /.well-known/security.txt.

## Acceptance criteria

- Each item above works, and `npm run verify` passes.

## Acceptance status

Met locally. Live checks follow the Pages deploy.

## Tests / validation performed

- `npm run verify`: passed, 0 vulnerabilities.
- Homepage screenshots at 1435, 1024 and 390 pixels wide: no horizontal overflow.

## Evidence files produced

- docs/test/test155.md.

## Boundaries

- Search on History covers the projects loaded so far, and the page says so.

## Follow-up work

- Renew the Expires date in security.txt before 2027-12-31.
