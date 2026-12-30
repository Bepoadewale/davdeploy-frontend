# Customer trust and pilot guide

This guide summarizes what a customer can expect before connecting a repository or AWS account.
The public pages at [davdeploy.tech](https://davdeploy.tech) carry the current customer-facing
version: [security](https://davdeploy.tech/security), [privacy](https://davdeploy.tech/privacy),
[pilot terms](https://davdeploy.tech/terms), [pricing](https://davdeploy.tech/pricing),
[disconnect](https://davdeploy.tech/disconnect), [FAQ](https://davdeploy.tech/faq), and
[support](https://davdeploy.tech/support).

## Security and ownership

DavDeploy currently supports AWS. Customer workloads and their application data are created in the
customer's AWS account. The customer installs the AWS connection stack and reviews the estimated
cost and exact saved plan before an authorized workspace member approves an apply. The model can
propose infrastructure but has no approval or execution authority.

Private GitHub access uses the configured GitHub App. The source token is short-lived, restricted to
one selected repository and read-only. Plans bind to a full commit SHA, and the build checks out the
same SHA. Compatibility discovery does not run repository code; the supported builder handles only
the documented repository layouts. DavDeploy does not claim an independent security certification.

## Privacy and source data

The product processes sign-in and workspace membership, repository and commit references, workload
descriptions, bounded repository analysis, plan and approval records, usage information and support
requests. A planning request may send the workload description, source reference and bounded
repository context to the configured model service. Do not submit credentials, secrets or
production records in those fields.

Workspace export/deletion requests are recorded for operator processing. A request is not a
completed deletion, and automatic purging is not claimed. Any pilot-specific retention and data
processing commitments must be supplied in writing before paid work begins.

## Price and AWS billing

DavDeploy does not have self-service checkout or a published fixed subscription price. A guided
pilot has a written scope and DavDeploy quote before paid work starts. AWS bills the customer
directly for approved resources and usage. A DavDeploy estimate is a monthly planning range, not an
invoice, guarantee or hard cap. AWS budget notifications are alerts; they do not stop resources.

## Disconnect, export and deletion

First tear down workloads no longer needed and inspect the result, survivors and any final backup
you chose to retain. Remove the GitHub App installation to end source access. Remove the AWS
connection role stack only after checking there are no active operations that need it. Submit any
workspace export or deletion request through the account controls or support; wait for written
completion confirmation.

## Support and pilot expectations

The current support channel is [support@davdeploy.tech](mailto:support@davdeploy.tech). Include a
workspace/project name, approximate time, visible run or plan reference, and the step that needs
help. Never email passwords, one-time codes, AWS keys, GitHub tokens, private keys or production
data. Response expectations are agreed per pilot; there is no general service-level commitment.

Before onboarding, the customer and DavDeploy confirm workload fit, supported repository layout,
AWS region, source access, fees, support contact, privacy handling, retention and applicable
written terms. The public pages are a concise product summary; the written pilot agreement governs
the purchased service.
