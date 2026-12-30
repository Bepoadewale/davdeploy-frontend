# API integration

## Base contract

Set `VITE_API_BASE_URL` to the HTTPS origin of the deployed davdeploy API, with no trailing
slash. Production intentionally has no localhost default. `src/api/client.ts` owns URL joining,
bearer headers, JSON handling, timeouts, cancellation, safe retries, error normalization, and
request/correlation ID capture.

Only GET/HEAD/OPTIONS are retried automatically. Planning, approval, connection, credential,
deletion, publication, and execution requests are never automatically retried. The client accepts an
explicit idempotency key, but the backend remains responsible for idempotent semantics.

## Endpoints consumed

The client uses existing backend routes:

- identity: `POST /api/v1/auth/local-login` (development only), `GET /api/v1/me`, and
  `POST /api/v1/onboarding` for a provider-verified identity without an existing membership;
- workspace: dashboard, members, invitations, usage, subscription, API credentials, support, and
  `POST`/`GET /api/v1/data-lifecycle` for workspace export/deletion requests and their recorded
  status. A `READY` export has a verified private S3 object; an administrator can call
  `GET /api/v1/data-lifecycle/{request_id}/download` for a 15-minute link. Exports are capped at
  25 MiB and 50,000 rows. A `REQUESTED` deletion is still pending review and is not a deletion
  receipt;
- GitHub: connection, installations, repositories, and branches;
- cloud providers: connection onboarding, verification metadata, and disconnect;
- planning: projects, repository discovery, intents, deployment plans, and customer reviews;
- governance: submit, exact-digest decisions, revisions, comments, desired-state publications,
  readiness preflights, Terraform plan-only evidence, guarded run requests, and local dry-runs;
- deployment (the customer's own AWS account): `generated-plan-runs` (plan, replan),
  `generated-plan-artifacts` (review, permission preflight, approval, and `apply`, which carries
  `database_final_snapshot: RETAIN | DISCARD` for a teardown that removes a database), and
  `generated-plan-apply-runs` (progress, health and the teardown result). The permission preflight
  is a worker job: `POST` queues it and answers `QUEUED` or `RUNNING`, and `checkPermissions` polls
  `GET` on the same path every 3 seconds for the result. A failed apply run carries
  `failure_guidance` (what went wrong and what to change), and a failed packaging run carries
  `failure_reason`;
- AWS connection: `aws-quick-create` (the one-stack setup link), `aws-verify` and its jobs, and
  `aws-existing-role`. A permission preflight or spend limit may return `role_update`: the stack to
  update, its template URL and any `parameters` to set. `RoleUpdateInstructions` renders it;
- spend: `GET` and `PUT /api/v1/projects/{project_id}/spend-limit`. AWS Budgets in the customer's
  account sends the alerts; spend results identify their source, current-month period and retrieval
  time. Actual project charges can include earlier revisions, and missing values stay unavailable;
- blog: public posts and comments, plus author-only management;
- observation: environments, audit evidence, and persisted plan execution records.

The endpoint inventory is deliberately versioned. `contracts/openapi-v1.json` is the backend OpenAPI
snapshot used for this extraction, and `npm run check:contract` verifies every operation required by
the frontend. Response types in `src/api/contracts.ts` include
only fields the UI consumes and preserve unknown backend evidence rather than interpreting it as
authority.

## Error behavior

- `401`: sign-in is required or expired; the UI returns to the identity flow.
- `403`: a server permission decision; the UI explains denial and never offers a bypass.
- `409`: stale digest/state or conflicting workflow transition; refresh the immutable record.
- `429`: respect backend throttling or subscription quota denial; the error identifies the metric
  and limit. Do not promise a fixed reset time for cumulative entitlements.
- `5xx`/network/timeout: show a bounded retry for safe reads; mutations require explicit user action.

Backend responses may include `X-Request-ID` or `X-Correlation-ID`. The normalized `ApiError`
retains it for support diagnostics without logging tokens or request bodies.

## Backend requirements

The cloud API must allow only the exact production and preview origins chosen by the operator, permit
`Authorization` and `Content-Type`, answer OPTIONS, and expose request ID/version headers as needed.
Do not configure wildcard credentialed CORS. Preview origins should not receive production tenant
data unless explicitly allowlisted and protected by the same identity policy.
