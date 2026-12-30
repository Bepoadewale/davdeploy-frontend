# Test evidence — PR 137

## Commands executed

- GitHub Actions run [52588109833](https://github.com/Bepoadewale/davdeploy-frontend/actions/runs/52588109833) passed all five checks on code head `33f4ed1`: verify, browser-acceptance, PR evidence, secrets and Cloudflare Pages.
- No local test suite was run, following the owner's CI-first instruction for this project.
- Initial run `52581025151` found Prettier formatting issues in the supported-app guide and browser tests. Both were corrected before the previous passing candidate.
- The review fix keeps detected supported paths visible while AWS inventory checks continue; browser workflow coverage checks both messages together. The GitHub `verify` job runs the clean install and full verification suite on a fresh runner, and `browser-acceptance` runs separately.
- Run [52589829036](https://github.com/Bepoadewale/davdeploy-frontend/actions/runs/52589829036) initially failed one unrelated `DeploymentActions.test.tsx` case (`hands a replaced revision over to the revision that governs`; `useAsync` received an undefined loader result). The affected job was rerun and passed; the new supported-layout workflow test passed in both attempts.
- GitHub Actions run [52605069957](https://github.com/Bepoadewale/davdeploy-frontend/actions/runs/52605069957) passed all five checks on evidence head `36b3cde`: verify, browser-acceptance, PR evidence, secrets and Cloudflare Pages.
- The branch is rebased on current main, which includes the merged Release 7 and Release 8 frontend changes. A fresh hosted run is required for the rebased candidate.

## Result

The earlier code and evidence candidate passed all five required checks in run `52605069957`. Browser workflow coverage validates that unsupported layouts stop before AWS inventory and plan creation, supported paths remain visible during later progress, and supported results continue through the planning workflow. The current-main rebase remains pending hosted verification.

## Execution boundary

No AWS plan, apply, customer deployment, or customer data operation was performed.

## Known limitations

- The real hosted private-repository selection and artifact-build journey is unverified.
- PR #137 depends on the paired backend API behavior in PR #956.
