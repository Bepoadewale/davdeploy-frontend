# test149: frontend dev dependency updates

## Commands executed

- For each of #82–#86 alone on main: `npm install -D <package>@<version>` then `npm run verify`.
- With the four accepted updates together: `npm run verify`.

## Result

- plugin-react 6.2.1, globals 17.13.0, jest-dom 7.0.1: verify passed alone.
- jsdom 31.0.0: one failure (`toHaveStyle({ fontWeight: 'bold' })` on `<strong>`), fixed by checking the element's tag.
- TypeScript 7.0.2: lint fails, `typescript-eslint does not support TS 7.0`; left out.
- All four together: verify passed (230 tests).

## Execution boundary

Local checks and CI only; nothing deployed beyond the normal Pages build.

## Known limitations

- TypeScript stays on 5.9.
