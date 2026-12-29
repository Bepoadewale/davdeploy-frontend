# Supported application layouts

DavDeploy checks the repository before paid AWS planning. The current supported root layouts are:

| Repository root                      | Build path                     | What the check confirms                                                                            |
| ------------------------------------ | ------------------------------ | -------------------------------------------------------------------------------------------------- |
| `Dockerfile`                         | Isolated container image build | A root Dockerfile exists; the builder validates and builds it.                                     |
| `index.py`                           | Python 3.12 Lambda package     | The entry file exists; the packager checks `index.handler` while creating the package.             |
| `index.html`                         | Static website                 | A root HTML entry page exists.                                                                     |
| `package.json` with a `build` script | Static website                 | A build script exists; the builder runs it and looks for an output folder containing `index.html`. |

The check reads repository metadata and bounded root-level manifests. It does not execute your code. The isolated builder checks the selected source again before producing an artifact.

Nested monorepos and other runtimes are not recognized yet. Move the intended application to a supported root layout or contact support with the repository structure and the error shown in DavDeploy. A green layout check is not a guarantee that the application will build or that every runtime dependency is compatible.
