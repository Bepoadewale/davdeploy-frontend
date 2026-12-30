# Customer offboarding

Disconnecting an account in DavDeploy removes the product's connection record. It does not delete
the AWS roles or GitHub App installation in accounts your organization owns. Follow these steps so
you do not strand a live workload:

1. In DavDeploy, tear down each workload and wait for `DESTROYED_VERIFIED`. If a teardown is
   incomplete, resolve every listed survivor before removing the AWS connection.
2. In **Connections**, disconnect the AWS account. This prevents DavDeploy from using the saved
   role ARNs again.
3. In the customer AWS account, delete the DavDeploy CloudFormation stack. For the current
   one-stack connection, its name is `davdeploy-Connect-<connection-id>`. For older connections,
   remove the `davdeploy-Discovery-…`, `davdeploy-Plan-…`, and `davdeploy-NovaApply-…` stacks that
   hold the roles. Verify `DELETE_COMPLETE` for each stack and confirm its DavDeploy IAM roles are
   absent. If deletion fails, contact support with the response request ID if available; do not
   remove individual role resources while a workload still needs them for teardown.
4. In the customer GitHub organization, uninstall the DavDeploy app from **Settings → GitHub
   Apps → Installed GitHub Apps**. Restrict the app to only the repositories it needs before
   uninstalling if you are keeping it for another workspace.
5. To export DavDeploy workspace records, submit an export request in **Settings → Workspace data**.
   After the backend release is deployed, wait for `READY`, then use **Get download link**. The
   signed link expires after 15 minutes; the export is limited to 25 MiB and 50,000 records, and the
   stored file becomes eligible for cleanup after seven days. If the request fails or the file has
   expired, contact `support@davdeploy.tech`.
6. A deletion request in **Settings → Workspace data** first shows its scope and retained
   exceptions. Type the displayed workspace-specific phrase to confirm. The worker then removes
   verified workspace records, DavDeploy-managed connection/webhook secrets and exact DavDeploy
   object versions and reports completion only after its inventory check passes. If it reports
   failure, contact `support@davdeploy.tech` with the request ID. Customer AWS role stacks and
   GitHub App installations stay in their owner accounts;
   logs and database backups follow their configured retention periods. Disconnecting an account
   does not remove those customer-owned resources.

The Connections page explains the AWS and GitHub access boundary next to each account. A successful
metadata disconnect is not proof that customer-owned AWS roles or the GitHub installation were
removed; verify each in its owner console.
