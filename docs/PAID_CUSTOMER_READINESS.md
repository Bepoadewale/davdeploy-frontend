# Paid customer readiness

This is the frontend side of the shared eight-release plan in the API repository at docs/PAID_CUSTOMER_READINESS.md. The API document is canonical for all 58 tasks. IDs below match it exactly.

## Releases

## Release 1 — Hosted reliability and release verification

**Tasks:** F9.

Show every plan-scoped permission gap with its AWS action, target resource and decision, then explain the supported repair path before approval.

**Exit evidence:** the plan page distinguishes a stale role that can be updated through its CloudFormation stack from an AWS policy denial that needs account-administrator review, and never suggests retrying deployment with broader access.

## Release 2 — Private repositories and compatibility

**Tasks:** F3, F4, FD3, FD4.

Support private repository selection through the documented API, show repository compatibility before customer cloud planning, and explain how to connect a private GitHub repository and what application structures are supported.

**Exit evidence:** an invited customer can select an authorized private repository, see compatibility results, and receives actionable reasons for unsupported applications.

## Release 3 — Customer isolation and abuse prevention

**Tasks:** F14.

Show organization-level usage limits, throttling responses and a safe retry time without exposing internal tenant identifiers.

**Exit evidence:** rate-limited customers understand when they can try again and do not mistake HTTP 429 for a deployment failure.

## Release 4 — Recovery, monitoring and offboarding

**Tasks:** F10, F15.

Show teardown survivors and retained backups accurately. Provide customer cancellation, data export/deletion request and access-removal status.

**Exit evidence:** a customer can see exactly what remains after teardown and can follow the account/data exit path.

## Release 5 — Onboarding and deployment experience

**Tasks:** F2, F5, F7, F8, F17, FD1, FD2, FD9, FD10.

Guide first-time setup, clarify exact plan approval, show truthful progress and next steps, explain failures and permission fixes, and validate keyboard, assistive technology, mobile and browser behavior. Publish the corresponding setup, AWS connection, deployment, update, rollback and troubleshooting guides.

**Exit evidence:** an unfamiliar developer completes a supported browser deployment and can recover from common setup and deployment failures.

## Release 6 — Cost visibility and usage management

**Tasks:** F6, F16.

Explain what the estimate covers and excludes, and show actual AWS spend beside estimates only when supported billing evidence exists.

**Exit evidence:** the customer can distinguish a model estimate, AWS budget alert and observed AWS charge.

## Release 7 — Positioning, trust and customer documentation

**Tasks:** F1, F11, F12, FD5, FD6, FD7, FD8, FD11, FD12, FD13.

Lead with the AWS customer outcome and supported workload boundary. Publish accurate security, privacy, terms, pricing, disconnect, FAQ and support information. Provide a paid-pilot signup that sets realistic support expectations.

**Exit evidence:** public pages describe currently shipped AWS functionality and disclose AWS billing, permissions and support boundaries before account connection.

## Release 8 — Paid pilot operations

**Tasks:** F13, FD14.

Make support reporting contextual, and publish a real end-to-end walkthrough with evidence from a customer-owned AWS account.

**Exit evidence:** the customer can submit a useful support report, and the walkthrough shows the approved lifecycle and verified teardown.

## Frontend task register

| ID   | Release | Task                                               |
| ---- | ------: | -------------------------------------------------- |
| F1   |       7 | AWS-specific landing page positioning              |
| F2   |       5 | Guided first-time onboarding                       |
| F3   |       2 | Private repository selection and deployment        |
| F4   |       2 | Pre-plan compatibility results                     |
| F5   |       5 | Clear infrastructure plan and approval             |
| F6   |       6 | Cost evidence and assumptions display              |
| F7   |       5 | Deployment progress and next steps                 |
| F8   |       5 | Actionable failure and recovery messages           |
| F9   |       1 | Plan-scoped permission failure and repair guidance |
| F10  |       4 | Teardown survivor and retained-resource reporting  |
| F11  |       7 | Security and trust pages                           |
| F12  |       7 | Pricing and pilot signup                           |
| F13  |       8 | Contextual support submission                      |
| F14  |       3 | Usage limits and retry guidance                    |
| F15  |       4 | Cancellation, export and deletion requests         |
| F16  |       6 | Estimated vs actual AWS spending                   |
| F17  |       5 | Mobile, accessibility and browser checks           |
| FD1  |       5 | Getting started                                    |
| FD2  |       5 | AWS account connection                             |
| FD3  |       2 | Private GitHub connection                          |
| FD4  |       2 | Supported apps and requirements                    |
| FD5  |       7 | Security and ownership                             |
| FD6  |       7 | Privacy policy                                     |
| FD7  |       7 | Terms of service                                   |
| FD8  |       7 | Pricing and AWS billing                            |
| FD9  |       5 | Deploy, update and rollback                        |
| FD10 |       5 | Troubleshooting                                    |
| FD11 |       7 | Teardown and disconnect                            |
| FD12 |       7 | FAQ                                                |
| FD13 |       7 | Support contact and expectations                   |
| FD14 |       8 | Real deployment walkthrough                        |

## Coordination

Use the same task IDs in API PR #954. Do not implement frontend authorization, authoritative cost math or cloud execution. Each customer-facing state must be backed by the API response and current execution evidence.
