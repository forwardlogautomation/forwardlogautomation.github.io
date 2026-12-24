# Operator Shift

forwardlogautomation.github.io/operator-shift/ : first-person 3D game, the operator's job at four stations
(wheel sorter, putwall, TSORT, AirRob PRO), 40 seconds each.

- One page, no backend. The cinematic look comes from the shared `/3d-simulation/sites/real/cine.js`; on slow devices it switches off by itself. three.js 0.160.0 loads from cdn.jsdelivr.net.
- **No sign-in:** anyone with the link can play, so it can be sent to clients. Keep client names and client data out of it.
- The main page shows its tile to every signed-in person (`OPEN` in `/index.html`); it has no column in the control centre.
- Round length and machine speed are the constants at the top of the page's script.
- Best scores stay on the device (localStorage `ops_scores`).
- `/3d-simulation/games/operator-shift.html` and `/3d-simulation/#operator-shift` (its first address) forward here.
