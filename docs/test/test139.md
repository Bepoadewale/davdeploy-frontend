# test139 — frontend Release 4

Date: 2026-12-30
Execution type: GitHub Actions CI only; no local test suite
Customer repository: none
Code commit: bdb8974
Evidence commit: 268271f
AWS account: none accessed
AWS region: none

## Commands executed

- Frontend GitHub Actions run `52623519559` failed `pr-evidence` because ticket139 did not have the
  required section headings. The verify job found Prettier differences in three files.
- Run `52624839543` passed `browser-acceptance`, `pr-evidence`, and `secrets`; `verify` stopped at
  Prettier differences in two files.
- Run `52625658397` passed browser acceptance (19 tests), PR evidence, and secrets. `verify` then
  found a `Date` rendering type error in the request history.
- Run `52626394572` found two issues in the new coverage: an incomplete cloud-connection fixture
  and em-dash source copy. The copy was changed to plain punctuation, and the fixture now matches
  the API's connection fields.
- Run `52627615243` isolated the remaining fixture issue to a missing GitHub connection `execution`
  state consumed by the status badge. The fixture was corrected.
- Run `52629098372` passed the complete `verify`, `browser-acceptance`, `pr-evidence`, and `secrets`
  jobs on `bdb8974`.
- Run `52629739067` found a Prettier-only difference in the acceptance table; it was formatted.
- Run `52630318027` passed all Frontend CI jobs on evidence commit `268271f`.
- Docs-only offboarding update `ecd9124` triggered Frontend CI run `52633551260`; its first verify
  attempt hit one asynchronous hook test failure, then the failed job rerun passed. Browser
  acceptance, PR evidence and secrets scans also passed on that head.
- No local test suite was run, following the owner's CI-first instruction.
- No customer data request was submitted and no workload was changed.
- Candidate run `52640427892` passed browser acceptance, PR evidence, secrets scan and Cloudflare
  Pages. Verify found one stale assertion that expected a deletion button on a developer account;
  the UI correctly restricts data requests to administrators, so the assertion now verifies the
  button is absent. A fresh run is pending.
- Run `52641098593` passed all frontend jobs, including Verify, browser acceptance, PR evidence,
  secrets and Cloudflare Pages. A follow-up checks that an expired export link can be refreshed;
  those changes are pending CI.
- Run `52641768911` passed browser acceptance, PR evidence, secrets and Cloudflare Pages. Verify
  rejected `Date.now()` during render as impure; the UI now always offers a deliberate fresh-link
  action, and the expiry-refresh test covers that path without render-time clock reads.
- Run `52642376856` passed Verify, browser acceptance, PR evidence, secrets and Cloudflare Pages on
  the export-link refresh candidate.
- The offboarding guide explains export readiness, size/link/retention limits, typed deletion
  confirmation, verified completion and retained exceptions.
- Run `52643699495` passed Verify, browser acceptance, PR evidence, secrets and Cloudflare Pages on
  head `70199016` after the documentation update.

## Result

- Earlier full frontend CI and browser acceptance passed, including export link refresh behavior.
- This candidate now requires a typed phrase before it confirms deletion, shows ownership/retention
  exceptions, and reports completion only from the backend's verified response, including counts for
  managed-secret and S3-version cleanup. Fresh CI is pending; hosted behavior still awaits backend
  deployment.

## Execution boundary

Only the frontend repository and GitHub Actions runner were used. No customer AWS account, source
repository, or production workspace was accessed.

## Known limitations

- Backend PR #958 must merge and deploy before request history, deletion confirmation and teardown
  results can be verified in the browser.
- No customer deletion request has been confirmed or processed by this frontend candidate.
- Customer-owned AWS roles and GitHub App access must be removed in their owner consoles.
- Release 4 candidate run `52639957805` passed browser acceptance, PR evidence, secrets scan, and
  Cloudflare Pages. Verify failed only because Prettier needed formatting in `SettingsPage.tsx` and
  this ticket; those formatting corrections are now committed for a fresh run.
