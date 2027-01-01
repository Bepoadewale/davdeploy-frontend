# test153: Turnstile on account creation

## Commands executed

- `npx vitest run src/pages/LoginPage.test.tsx`: 14 passed.
- `npm run verify`: passed.

## Result

- With a site key, the widget renders with that key. Submit stays disabled until the callback supplies a token, and `startEmailSignUp` receives it.
- Sign-in shows no widget. Without a key, account creation passes `null` and behaves as before.

## Execution boundary

Local tests. It takes effect once `VITE_TURNSTILE_SITE_KEY` is set in the Pages build.

## Known limitations

- A visitor who blocks challenges.cloudflare.com cannot create an account while the check is on.
