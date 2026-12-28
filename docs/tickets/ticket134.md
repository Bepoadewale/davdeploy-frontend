# ticket134: offer custom domains for virtual machine and Kubernetes plans

PR: #134
Branch: custom-domains-vm-eks

## Problem / goal

Backend #943 lets the virtual machine and Kubernetes blueprints serve a custom domain. The web app offered the field, and showed the DNS records, only for static websites.

## Current repo state

- `ConstraintRevision` showed the custom-domain field only for `aws-s3-cloudfront-static`.
- `PlanPage` showed `CustomDomainPanel` only for that profile.

## Research / references used

- Backend `served_custom_domain`: the static website, `aws-ec2-managed`, `aws-gpu-inference` and `aws-eks-governed`. CPU inference runs on the container blueprint, which has no CloudFront distribution yet.

## Work planned for the PR

- The custom-domain field is offered to the profiles served through CloudFront.
- The DNS-records panel shows for any approved plan with a hostname.
- The domain panel's wording no longer says "site".

## Acceptance criteria

- A VM, GPU or Kubernetes plan can set a hostname; other workloads still see no field.

## Acceptance status

Met.

## Tests / validation performed

- `npm run verify`: passed (204 tests).

## Evidence files produced

- `src/pages/ConstraintRevision.test.tsx`

## Boundaries

- UI only; the backend decides which services serve the hostname.

## Follow-up work

- Container services, once they have a distribution.
