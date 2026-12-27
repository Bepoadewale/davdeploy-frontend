# ticket121: a project spend limit, alerted by AWS Budgets

PR: #121
Branch: feat/spend-limits

## Problem / goal

Customers want a monthly spend limit for each project and email alerts as
spend nears it. Per the product owner, DavDeploy must not send those emails:
AWS sends them from a budget in the customer's own account (backend #891).
The customer should have to do as little as possible.

## Current repo state

The plan form already asks for a monthly budget, but only as a planning
constraint. No page showed spend or alerts.

## Research / references used

- Backend #891: `GET` and `PUT /api/v1/projects/{id}/spend-limit`, plus
  `access_mode: spend-alerts` on the AWS quick-create link.
- AWS Budgets sends each alert to at most 10 email addresses.

## Work planned for the PR

- Plan form: a "Spend alert emails" field next to the monthly budget,
  pre-filled with the signed-in user's email from the identity token. When an
  administrator creates the plan, the budget becomes the project's spend
  limit. A failure there never stops planning.
- Plan page: a spend limit panel. It shows the limit, the addresses AWS emails
  and when, the budget's state, and this month's spend and forecast as AWS
  reports them. Administrators can change the limit or emails. When the
  connection lacks the spend alerts role, the panel offers "Turn on spend
  alerts in AWS", which opens a one-stack link. The panel explains the cost tag
  delay and the organization management-account case. It hides itself if the
  limit cannot be read.
- API contract types and the synced OpenAPI copy.

## Acceptance criteria

- A new plan sets a limit equal to its budget, with the user's email as the
  default alert address.
- Only administrators can edit the limit; the panel says AWS, not DavDeploy,
  sends the alerts.
- A connection without the role can add it from the panel in one step.

## Acceptance status

Met in unit and browser tests. A live check follows the backend deploy.

## Tests / validation performed

- `npm run verify`: passed.
- `npx playwright test`: passed.

## Evidence files produced

Screenshots of the panel on desktop and mobile were reviewed during
development; they are not committed.

## Boundaries

- Spend figures come from AWS Budgets and can be up to a day old.
- Nothing pauses at the limit yet.

## Follow-up work

- Pause at the limit.
