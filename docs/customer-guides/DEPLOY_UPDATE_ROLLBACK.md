# Deploy, update and recover

## Deploy an approved plan

On the plan page, review the exact Terraform plan and its cost evidence. Run the plan-specific AWS
permission check, resolve any reported gap, and approve the plan you reviewed. Then use the separate
deploy action. The UI shows packaging, planning, permission, apply and health-check states from
backend records; approval alone is not a deployment.

Wait for the application health check before treating the workload as live. If apply succeeds but
health checks fail, infrastructure may exist while the application is unhealthy. Read the recorded
failure guidance and support evidence before changing or retrying anything.

## Update an application

The manual path is to create a new plan for the desired repository version, review the new
architecture and cost evidence, approve that exact plan, pass its permission check and deploy it.
Previous approval does not carry over to a changed plan.

The plan page may also offer **Deploy on push**. It is opt-in and has separate standing-approval
controls. Only the changes the UI identifies as eligible can use that approval; other plan changes
must wait for a new review. Confirm the currently displayed scope and certification status before
relying on this path in a customer environment.

## Rollback and teardown

DavDeploy does not present a one-click rollback action. To restore an earlier application version,
prepare a new plan for the intended source version and follow the normal review, permission-check
and approval steps. Confirm the result with the application health evidence.

Teardown is a separate reviewed plan. It can preserve a final database snapshot when the UI offers
that choice. After apply, inspect the teardown result for resources that remain or snapshots retained
for recovery. Do not treat a submitted teardown or a successful Terraform apply as proof that every
resource is gone.
