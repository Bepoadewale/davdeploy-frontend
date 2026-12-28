# test134: offer custom domains for virtual machine and Kubernetes plans

## Commands executed

- `npm run verify`

## Result

Passed: 204 tests, including the domain field for `aws-ec2-managed`, `aws-gpu-inference` and `aws-eks-governed`.

## Execution boundary

Component tests with a mocked API.

## Known limitations

- Not exercised against the deployed backend.
