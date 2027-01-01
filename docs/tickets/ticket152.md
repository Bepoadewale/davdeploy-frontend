# ticket152: self-serve public site

## Problem / goal

The public site still described an invitation-only pilot. The home page's main button emailed about a "guided pilot", the pricing page said there was no self-service checkout and published no price, and the terms and privacy pages were summaries pointing to "written pilot terms". Customers need to sign up directly and read real terms, a privacy policy, an acceptable-use policy, the subprocessor list and prices. The site also had no public status page.

## Current repo state

- PublicCustomerInfoPage held pilot copy for security, privacy, terms, pricing, disconnect, faq and support.
- The HomePage CTA was a mailto.

## Research / references used

- The backend's trial: 14 days, with 25 plans, 25 repository analyses and 10 deployment jobs (`ProductService.subscription`). Paid plans are activated by an operator; there is no card checkout.
- Subprocessors in use: AWS (including Cognito and Bedrock), Cloudflare, GitHub, Resend.

## Work planned for the PR

- Home CTA "Start your free trial" → `/login?mode=create-account`; LoginPage honours `mode`.
- Terms of Service, Privacy Policy, and new Acceptable Use Policy and Subprocessors pages, each with a last-updated date.
- Pricing: free trial, Starter US$49 and Team US$149 per workspace per month, upgrade by invoice.
- Pilot wording removed from security, disconnect, FAQ and support.
- `/status`: a public page that checks the API's `/healthz` from the visitor's browser and describes the Route 53 monitoring.
- The footer links to every page.

## Acceptance criteria

- No public page describes an invitation-only pilot.
- Every legal page and the status page is reachable from the footer.

## Acceptance status

Met. The legal texts need a lawyer's review before they are relied on, and the prices need the owner's confirmation.

## Tests / validation performed

- PublicCustomerInfoPage, HomePage, LoginPage and StatusPage tests. `npm run verify` passed.

## Evidence files produced

- docs/test/test152.md.

## Boundaries

- No payment processor; paid plans are invoiced.

## Follow-up work

- Legal review of the Terms, Privacy Policy and AUP, and the governing-law clause.
- Card checkout if wanted.
