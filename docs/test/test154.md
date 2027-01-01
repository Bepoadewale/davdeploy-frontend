# test154: frontend dependency updates

## Commands executed

- `npm ci`
- `npm install -D vite@^8.4.6 eslint@^10.17.0 typescript-eslint@^8.79.0`
- `npm update cross-spawn minimatch`
- `npm run verify`

## Result

- Resolved versions: vite 8.4.6, eslint 10.17.0, typescript-eslint 8.79.0, cross-spawn 7.1.2, minimatch 11.0.33.
- `npm run verify` exited 0: every check passed, and the audit found 0 vulnerabilities.

## Execution boundary

- Local checks only. The site is deployed by the normal Pages build after merge.

## Known limitations

- None.
