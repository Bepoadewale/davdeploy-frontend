# Guided customer deployment walkthrough

This is the operator's run sheet for a current guided DavDeploy pilot. It describes the intended
customer journey; it is not proof that a new hosted workload has completed. Record the actual run
and teardown evidence before publishing a customer-specific walkthrough or claiming certification.

## Before the call

Agree the application, supported root-level repository layout, repository visibility, AWS account
and region, authorized customer contacts, pilot quote, support contact, retention expectations and
the written terms. Confirm the customer's AWS budget-alert setup and explain that alerts do not
stop resources. Do not accept passwords, keys, one-time codes or production data in the call notes.

## Customer journey

1. The customer signs in and creates or joins the correct workspace.
2. They connect a GitHub installation and select the repository and branch. DavDeploy shows the
   compatible application shape and the pinned source commit.
3. They connect their AWS account using the DavDeploy connection stack. The customer checks which
   plan and deploy roles are present; a permission gap points to the exact stack update needed.
4. They describe the workload and review the generated architecture, assumptions, estimated monthly
   range and exclusions. If the plan is incomplete, revise requirements instead of approving it.
5. They review the exact saved plan digest and approve only if the changes and estimate are
   acceptable. Approval is a separate action from apply.
6. DavDeploy applies the approved plan through the configured role and checks application health.
   Record the run reference, health outcome, source commit and displayed cost evidence.
7. If something fails, use the plan/run page's contextual support link. The support form attaches a
   workspace-verified run reference; include the visible error and omit secrets.
8. Review the live application and the AWS cost view with the customer. Explain billing delay,
   unmodeled usage and that AWS budget alerts are notifications rather than enforcement.
9. When the pilot ends, request teardown, inspect the absence checks and any retained snapshot, then
   remove the GitHub installation and AWS connection only when no active operation depends on them.
10. Ask whether the customer requests data export or deletion. Submit the request and confirm its
    completion in writing; do not treat submission as proof of deletion.

## Evidence to publish after a real run

Keep the run and plan references, approved digest, pinned commit, permission result, apply result,
health response, teardown result, survivor/backup choice, and the matched estimate and AWS billing
period. Redact account IDs, customer names, repository URLs, source content, credentials and billing
details the customer has not approved for publication. Publish a recording only with the customer's
permission and after checking that secrets and account identifiers are not visible.

## Current status

This procedure is prepared for the guided pilot. No new hosted customer workload or live teardown
was executed for this documentation change. The current acceptance gate is a real hosted walkthrough
with a verified closeout record.
