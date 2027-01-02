# test159: wake-up hint and live results for progress

Date: 2027-01-02
Execution type: unit tests and live browser check

## Commands executed

- `npm run verify`: passed.
- Chrome on davdeploy.tech, signed in, sampling every progress bar.

## Result

- Sleeping database: the first `/me` request took 30.1 seconds. The bar moved from 11% to 90% and showed the hint after 5 seconds, then the page opened.
- Activity (load, refresh, older events), Overview, Settings, Plan history, Connections, New plan (connections, repositories, branches, public repository check), a plan page and its panels, and the status page all showed progress and ended at 100%.
- Only the pressed button filled.

## Execution boundary

- Read-only actions. No plan, deployment or setting was changed.

## Known limitations

- Entering an authenticator code needs the owner's device, so that wait is checked by a unit test only.
- Buttons that change data share the same component and were not pressed live.
