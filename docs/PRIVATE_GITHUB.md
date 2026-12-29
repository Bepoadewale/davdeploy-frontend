# Connect a private GitHub repository

1. Open **Connections** and authorize DavDeploy's GitHub App for the organization or repositories you want to use.
2. Return to **New plan** and choose the repository from **Connected repositories**. Choose the branch to review.
3. DavDeploy checks a small set of repository manifests and reports whether a supported application layout was found before it reads AWS inventory or creates a plan.

The app requests read-only access to repository contents. During a build, DavDeploy requests a short-lived token limited to the selected repository and the `contents:read` permission. The build is pinned to the commit SHA recorded during repository analysis, so later branch changes do not change the source for that plan.

If the installation does not include the repository, update the GitHub App installation's repository selection, then reload the page. If the repository is no longer available, reconnect or choose another repository. DavDeploy does not ask for a personal access token or an AWS access key.

See [supported application layouts](SUPPORTED_APPLICATIONS.md) for the current limits and what to change when a repository is not recognized.
