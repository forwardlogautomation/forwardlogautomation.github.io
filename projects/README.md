# Projects: the project view (version 2 of the main page)

forwardlogautomation.github.io/projects/ : one tile per client. A project opens on an **Overview** and has two more
tabs, **3D simulation** and **Sorting report**. Version 1, the main page with one tile per portal, is unchanged;
the "By portal / By project" switch on both pages moves between them.

- `#<id>` overview, `#<id>/3d` the 3D model, `#<id>/report` the sorting report. Each is a history step.
- The 3D tab loads the model from `/3d-simulation/sites/`. The report tab loads `/sorting-report/?embed=1#p=<key>`
  (the same page without its header). There is no second copy of either.
- Projects come from `SITES` in `3d-simulation/src/page.js` plus the Sorting Report backend's project list, matched by
  client name. A new project added to either one appears here (rebuild after changing `SITES`).
- **Access:** no key of its own. The 3D parts need `3d-simulation`, the report parts need `sorting-report`
  (Settings → Access).

Build: `python3 projects/src/build.py` (`3d-simulation/src/build.py` also runs it).
