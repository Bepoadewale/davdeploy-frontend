# ticket153: Turnstile human check on account creation

## Problem / goal

Self sign-up had no human check. davdeploy #1011 makes the Cognito pre-sign-up trigger verify a Cloudflare Turnstile token once a secret is configured. The create-account form has to show the widget and send its token.

## Current repo state

- `startEmailSignUp` sent `SignUpCommand` without validation data. The CSP allowed scripts only from 'self'.

## Research / references used

- Turnstile explicit rendering: `turnstile.render(element, { sitekey, callback, 'expired-callback', 'error-callback' })`. Tokens are single-use.
- Cognito `SignUp` `ValidationData` reaches the trigger as `request.validationData`.

## Work planned for the PR

- `VITE_TURNSTILE_SITE_KEY`. When it is set, create-account shows the widget and keeps the button disabled until a token exists. The token goes as `ValidationData turnstile_token` and is cleared after each attempt.
- CSP: `https://challenges.cloudflare.com` is added to `script-src` and `frame-src`.

## Acceptance criteria

- With a site key, sign-up cannot be submitted without a token, and the token reaches `startEmailSignUp`.
- Sign-in never shows the widget.
- Without a key, nothing changes.

## Acceptance status

Met in tests.

## Tests / validation performed

- LoginPage tests: 14 passed. `npm run verify` passed.

## Evidence files produced

- docs/test/test153.md.

## Boundaries

- The site key is public. The secret stays server-side in SSM.

## Follow-up work

- Create the widget in Cloudflare and set the site key and secret.
