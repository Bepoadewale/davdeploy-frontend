# Browser session token refresh and 30-day sign-in

## Goal

Keep a signed-in browser session active for DavDeploy's configured 30-day sign-in period. Refresh the 15-minute ID token silently; do not require the customer to enter their password and authenticator code every time that token expires.

## Current state

- Cognito is configured for a 30-day refresh token and 15-minute ID/access tokens.
- The Pages Function gives the ID cookie a 900-second lifetime, which is appropriate because it renews the ID token through Cognito.
- The refresh cookie currently lasts one day. The cookie writer URL-encodes values, but the parser forwards the encoded refresh token without decoding it. Cognito refresh tokens can contain characters that require URL encoding, so a refresh can fail and send the browser back through password and TOTP sign-in.
- The production deployment's refresh behavior has not yet been exercised in a live browser for this change.

## References

- `functions/api/v1/[[path]].ts`
- `functions/api/v1/[[path]].test.ts`
- `src/auth/AuthContext.tsx`
- `docs/CLOUDFLARE_DEPLOY_HANDOFF.md`
- AWS Cognito app client: 15-minute ID/access tokens, 30-day refresh token.

## Planned work

- Decode URL-encoded cookie values before using them for a Cognito token refresh; reject malformed values safely.
- Keep the 15-minute ID cookie and extend the HttpOnly refresh cookie to 30 days.
- Test a refresh token containing reserved URL characters and verify the renewed ID token and cookie lifetimes.
- Update the browser deployment handoff to describe the 30-day period and the silent 15-minute refresh.

## Acceptance criteria

- [ ] The Pages Function silently renews an expired 15-minute ID token using the stored refresh token without an MFA challenge.
- [ ] The refresh cookie is HttpOnly, Secure, host-only, SameSite=Lax, and expires after 30 days; the ID cookie remains 15 minutes.
- [ ] Reserved characters in an opaque Cognito refresh token survive the cookie round-trip unchanged.
- [ ] The existing Cognito app client remains configured for a 30-day refresh token and 15-minute ID/access tokens.
- [ ] Required CI passes, the production Pages deployment succeeds, and a browser session stays signed in across an ID-token refresh.

## Validation

Pending implementation and clean frontend verification.

## Evidence and boundaries

- The refresh cookie contains a refresh token, so it remains HttpOnly and is never copied into browser storage or logs.
- No Cognito MFA requirement is removed. Password plus TOTP is still required for a new sign-in after the 30-day refresh period or an explicit sign-out.
- The 15-minute access and ID token lifetimes remain unchanged.

## Follow-up

- Record the live production browser refresh and 30-day cookie configuration after deployment.
