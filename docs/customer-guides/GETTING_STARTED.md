# Getting started with DavDeploy

DavDeploy prepares an AWS deployment from a supported application repository. You can review the
estimated cost and exact infrastructure plan before you authorize a deployment.

## Before you begin

- Sign in to the DavDeploy workspace you were invited to use.
- Have the GitHub repository and branch for the application ready. Public repositories can be
  selected directly. A private repository must be available through the workspace's GitHub App
  installation.
- Have access to the AWS account where the workload should run, including an AWS administrator
  who can review the role setup when needed.
- Know the workload's purpose, expected traffic, region and monthly budget limit. Estimates depend
  on the inputs and assumptions shown with the plan; they are not an AWS bill or a spend cap.

## First plan

1. From the workspace overview, choose **Start setup** or **Create plan**.
2. Select the repository and branch, then describe the workload and its operating limits.
3. Enter the 12-digit AWS account ID. If the account is not connected, open **Connections** and
   choose an access option. See [AWS account connection](AWS_ACCOUNT_CONNECTION.md).
4. Submit the request. DavDeploy creates a project and prepares a proposal; this does not change
   AWS resources.
5. Review the selected architecture, resources, estimated cost, assumptions, exclusions and risks.
   Ask for a revision if the proposal does not match your needs.
6. Record approval only after reviewing the exact plan and its cost evidence. Approval records your
   decision; it does not deploy infrastructure.
7. Follow the plan-specific permission check, Terraform plan review and separate deploy action.
   DavDeploy reports deployment success only after the apply and application health evidence are
   recorded.

## If you need help

Use the workspace support form or email [support@davdeploy.tech](mailto:support@davdeploy.tech).
Include the project or plan ID and the request ID shown with the error. Never send passwords,
one-time codes, access keys or private keys.
