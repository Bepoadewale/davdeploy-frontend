# Troubleshooting

Start with the latest plan or run record. Note its state, the failure guidance, and any request ID.
Refresh the page before repeating an action whose outcome is uncertain. DavDeploy does not
automatically retry state-changing requests.

| Problem                                   | Safe next step                                                                                                                                                                                                  |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-in expired                           | Sign in again, then reopen the workspace and current plan.                                                                                                                                                      |
| Private repository is missing             | Confirm the GitHub App is installed for the right organization and repository. Do not create a personal access token for DavDeploy.                                                                             |
| AWS setup is incomplete                   | Open **Connections**, review the role state, finish the AWS stack or trust-policy step, and verify again.                                                                                                       |
| Plan request is rejected                  | Check the repository, branch, workload description, region and budget. Confirm that the requested application fits the currently supported workload types.                                                      |
| Permission check reports a missing action | Review the named action and resource. Update only the DavDeploy role stack if the UI offers a scoped update; for account-policy denials, contact your AWS administrator. Do not retry with broader permissions. |
| Plan, package or apply has failed         | Read its recorded failure guidance and request ID. Refresh the record before using a retry action; do not submit a duplicate mutation while the prior result is unknown.                                        |
| Apply completed but health check failed   | Treat the workload as unhealthy. Review the health details and logs available in the run record, then correct the application or prepare a new reviewed plan.                                                   |
| Teardown reports remaining resources      | Review each listed survivor and any retained snapshot. Remove only the resources the result identifies and verify the final state in AWS.                                                                       |

For help, use the workspace support form or email
[support@davdeploy.tech](mailto:support@davdeploy.tech) with the plan/run ID and request ID. Do not
include credentials, one-time codes, access keys or private keys.
