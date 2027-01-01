# test150: www redirect

## Commands executed

- `npx vitest run functions/_middleware.test.ts`, then `npm run verify`.
- Cloudflare API: created a proxied CNAME `www` → `davdeploy.tech`, and added `www.davdeploy.tech` as a Pages custom domain.

## Result

- Both middleware cases pass; verify passed.

## Execution boundary

The DNS record and Pages domain are live; the redirect goes live with this PR's Pages deploy.

## Known limitations

- The redirect runs in Pages Functions, so it counts toward the Free plan's function requests.
