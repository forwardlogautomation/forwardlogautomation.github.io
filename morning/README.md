# Morning Check

forwardlogautomation.github.io/morning/ : one line per sorter for yesterday, the ones to check first on top.

- No backend of its own: it reads `home` and `project` from the Sorting Report backend, so it needs access to
  `sorting-report` (Settings, Access). The main page shows its tile to everyone who has that (`WITH` in `/index.html`).
- `#2026-12-21` shows an earlier day. "Copy for WhatsApp" copies the same summary as text.
- The rules and their limits (`RULE`) are in `src/rules.js`, with no page code, so they can be tested on their own.
  Quantity is compared with days of the same kind; rejects and speed with the last 15 working days.
- This repo is public: never put sorting figures in it.

Build: `python3 morning/src/build.py`. Run it again after changing `index.html`, `3d-simulation/src/page.js` or
`sorting-report/src/page.js`.
