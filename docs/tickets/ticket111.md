# ticket111 — silently refresh browser sessions for 30 days

PR: https://github.com/Bepoadewale/davdeploy-frontend/pull/111

## Problem / goal

Keep browser sign-in active for the configured 30-day Cognito refresh-token period. The 15-minute ID-token expiry must be renewed silently, without asking customers for their password and authenticator code every time.

## Current repo state

- Frontend `main` now includes `37e6874` / PR #112, which renews the browser session when the ID-token cookie has expired during an idle gap.
- The live Cognito app client is configured for a 30-day refresh token and 15-minute access and ID tokens.
- The Pages Function still needs a 30-day refresh-cookie lifetime to match Cognito. It URL-encodes cookie values when setting them but did not decode them before sending the refresh token to Cognito. Reserved characters in the opaque token can therefore cause a failed refresh.
- Existing tests did not cover the encoding round-trip or 30-day browser-cookie lifetime.

## Research / references used

- `functions/api/v1/[[path]].ts` and its tests.
- `src/auth/AuthContext.tsx` and `src/auth/cognitoEmail.ts`.
- `docs/CLOUDFLARE_DEPLOY_HANDOFF.md`.
- AWS Cognito's live app-client configuration and [refresh-token documentation](https://docs.aws.amazon.com/cognito/latest/developerguide/amazon-cognito-user-pools-using-the-refresh-token.html).

## Work planned for the PR

- Decode percent-encoded cookie values safely before using them for Cognito token refresh.
- Keep the ID-token cookie at 15 minutes and make the HttpOnly refresh cookie last 30 days.
- Cover encoded refresh tokens with reserved characters, malformed encoding, silent refresh, and both cookie lifetimes.
- Update the production browser-session handoff to describe the 30-day period.

## Acceptance criteria

- [ ] An expired 15-minute ID token is refreshed silently through the same-origin Pages Function, including after the ID cookie expires during an idle gap.
- [ ] Reserved characters in the Cognito refresh token survive the cookie round-trip unchanged; malformed encoding fails closed.
- [ ] The refresh cookie is Secure, HttpOnly, host-only, SameSite=Lax, and lasts 30 days; the ID cookie remains 15 minutes.
- [x] Cognito remains configured for a 30-day refresh token and 15-minute access/ID tokens.
- [ ] Required CI passes, production Pages deployment succeeds, and an authenticated browser session survives an ID-token refresh without a new TOTP challenge.

## Acceptance status

The branch now includes main's idle-gap renewal change from PR #112. CI must rerun against the combined implementation. Production deployment and authenticated production browser verification remain pending.

## Tests / validation performed

- Read-only AWS check confirmed the live app-client token lifetimes: 30-day refresh token, 15-minute access and ID tokens.
- Before rebasing onto PR #112, required PR CI passed: `npm run verify`, `npm run test:browser`, and `npm run check:pr-evidence` in run [51775095325](https://github.com/Bepoadewale/davdeploy-frontend/actions/runs/51775095325). The combined branch needs a fresh CI run.
- Cloudflare Pages preview deployment passed for that earlier commit. Production deployment and a real authenticated session refresh still need verification after merge.

## Evidence files produced

- `docs/test/test111.md`
- `functions/api/v1/[[path]].test.ts`

## Boundaries

- MFA stays required for a new sign-in after explicit sign-out or refresh-token expiry.
- The 15-minute access and ID token lifetimes stay unchanged.
- Refresh tokens remain in Secure, HttpOnly, host-only cookies and never enter browser storage or logs.
- No customer infrastructure or backend Terraform is changed.

## Follow-up work

- After merge and the automatic Pages deployment, verify an authenticated browser refresh and record the result here.
