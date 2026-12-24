# Showroom planner

3D model of the Forwardlog showroom office in which the T-sort, the 3D sorter, boxes, chairs and shelves can be moved. Building, stairs, doors, sockets,
machine footprints and the five layout options come from the drawing Office Layout V5.1; heights (except the lamps, 5,325 mm) and today's positions were
worked out from eleven photos of 24 Dec 2026 (about 100 mm accuracy).

- `room.js` building, `items.js` things that move (`KIND` = kinds and sizes, `TODAY` = where they stand, `OPT` = the drawing's options, `SOCK` = sockets),
  `app.js` moving, measuring, checks, layouts, views, `sim.js` running machines and start, `page.html` page and panel.
- `python3 build.py` writes `../../sites/showroom.html` (light in `sites/real/showroom/light.js`); `python3 build.py one OUT.html` writes one file with everything inside.
- **When the building changes, bake the light again** (in `../../tools`): `cap.py showroom <cap>`, `bake.py showroom <cap> <out> 0.4 floor`, `bake.py showroom <cap> <out> 4 hall`,
  `bake.py showroom <cap> <out> 0.6 env`, `finish.py showroom <cap> <out> 2048`, then `python3 light.py <cap> <out>` here. Moving things needs no new bake.
- Saved layouts: on the website they stay in the browser (`s3d_showroom…`); in the copy on claude.ai they are shared through that page's store.
