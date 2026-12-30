# Connect an AWS account

DavDeploy operates in your AWS account through customer-owned IAM roles. It does not ask for AWS
access keys in the browser. A connection record alone does not prove that every role or permission
needed by a plan is ready.

## Choose an access option

Open **Connections**, enter the 12-digit AWS account ID, then choose the option that matches your
organization:

- **Plan and deploy** opens one CloudFormation stack for review. It includes discovery, planning and
  a bounded deploy role for plans you approve. Read the stack and role permissions in AWS before
  creating it.
- **Attach an existing role** uses a customer-managed read-only discovery role. Add the external ID
  displayed by DavDeploy to that role's trust policy, then return and verify it. Planning and deploy
  roles may need separate setup.
- **Read-only access** connects discovery only. Add planning and deploy access later if you decide
  to use those actions.

## Verify the connection

After creating or updating a role in AWS, return to **Connections** and choose **Verify setup** (or
the plan-only role verification action). Read the reported state. A verified identity does not
attest to all effective AWS permissions; DavDeploy checks plan permissions against each plan.

For a plan, the permission result identifies the AWS action and resource that need attention. If it
offers an update to the DavDeploy role stack, review and update that stack, then run the check again.
If an AWS Organizations service control policy, permission boundary or other account policy denies
the action, ask your AWS administrator to review that policy. Do not replace the role with a broader
administrator policy or keep retrying deployment.

Disconnecting a connection removes the DavDeploy connection record. It does not uninstall a
CloudFormation stack from your AWS account. Review and remove customer-owned role resources in AWS
when access should end; use the teardown and offboarding guide for the workload itself.
