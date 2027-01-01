# test152: self-serve public site and status page

## Commands executed

- `npx vitest run src/pages/PublicCustomerInfoPage.test.tsx src/pages/HomePage.test.tsx src/pages/StatusPage.test.tsx src/pages/LoginPage.test.tsx`: passed.
- `npm run verify`: passed. The audit step was retried after a DNS failure and found 0 vulnerabilities.
- Live: `curl -H "Origin: https://davdeploy.tech" https://api.davdeploy.tech/healthz` returned 200 with `access-control-allow-origin: https://davdeploy.tech`.

## Result

- Each of the nine information routes renders its new heading and text. The footer links include Terms, Acceptable use, Subprocessors and Status.
- The home CTA goes to `/login?mode=create-account`, which opens on "Create your workspace."
- The status page shows operational when `/healthz` returns `{"status":"ok"}`, and not reachable when the request fails.

## Execution boundary

Local tests plus the live CORS check. The pages go live with the Pages deploy.

## Known limitations

- The legal texts are drafts that need a lawyer's review.
- The status page is served from Cloudflare Pages, so it reports API problems but not a Pages outage. The Route 53 checks alert the operator in both cases.
