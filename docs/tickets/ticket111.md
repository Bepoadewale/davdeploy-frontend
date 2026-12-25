# ticket111 — the browser session renews after an idle gap instead of signing the user out

PR: [#111](https://github.com/Bepoadewale/davdeploy-frontend/pull/111)

## Problem / goal

Signed-in testing of davdeploy.tech on 25 December 2026 was signed out twice,
each time after about 15 minutes with no requests: the next page load got 401
from `/api/v1/me` and returned to the sign-in page.

Production uses the browser-session proxy (`functions/api/v1/[[path]].ts`). It
keeps the identity token in a cookie with `Max-Age=900`, the token's own
lifetime, and the refresh token in a 24-hour cookie. It renewed only when the
identity cookie was present and within 60 seconds of expiry. After an idle gap
the browser had already dropped the identity cookie, so the proxy forwarded the
request without credentials instead of renewing.

## Current repo state

`main` at `f645d64` (PR #110).

## Research / references used

- `functions/api/v1/[[path]].ts`; production bundle has `browserSessionProxy` enabled.
- Live session log: sign-in at 10:46:57 UTC, requests until 10:48:49, session storage
  cleared by the proxy hand-off, no renewal, signed out on the next load.

## Work planned for the PR

- The proxy also renews when the identity cookie is missing and the refresh cookie is
  present. With neither cookie, nothing changes.

## Acceptance criteria

- [x] Only a refresh cookie → the proxy renews, forwards the new bearer token and sets a new identity cookie.
- [x] No cookies → no renewal call.
- [x] Existing proxy tests pass; verification passes.
- [ ] Live: a session idle for more than 15 minutes continues on the next page load.

## Acceptance status

Local criteria met. The live idle check needs a fresh sign-in after merge.

## Tests / validation performed

See `docs/test/test111.md`.

## Evidence files produced

None committed.

## Boundaries

Changes the existing Pages Function only; no new Function or Worker. Cookies keep
`HttpOnly; Secure; SameSite=Lax`, host-only. No token reaches the browser bundle.

## Follow-up work

None.
