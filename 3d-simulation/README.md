# 3D Simulation portal

forwardlogautomation.github.io/3d-simulation/ : 3D walk-through models of our sorting sites.

- **All sites:** one card per site, grouped by stage, with search and a filter (All / Projects / Presales):
  - **Projects** (completed): JIFEE, AD Trends, Elgini, Watsons, GDEX, SNT.
  - **Presales** (still at tender): Ninso, Jaya Grocer.
  - **Showroom** (our own office): the planner in which the T-sort, 3D sorter and boxes can be moved. Not shown on the Projects page.

  Each site's `stage` in `src/page.js` is `'project'` or `'presales'`; when a tender is won and the project is
  complete, change its stage and rebuild with `python3 src/build.py`.
- **A site with a model:** the model fills the screen under the header (camera views, live parcel flow, drawing
  dimensions). Full screen button. NINSO has two layouts: V25 (current) and the previous V21, switched inside the model.
- **Names are hidden when a model opens** (labels and robot tags). The *Show names* button at the start of the view bar, or the L key, turns them on and off. Keep this in every new model.
- **A site without a model:** what is needed to build one (layout drawing, photos, chute list, heights and speeds).

| Site | Model | Opened as |
|---|---|---|
| JIFEE wheel sorter, realistic simulator (model, floor light and reflections made in Blender from the layout drawing and site photos; files in `sites/jifee/`) | `sites/jifee.html` | `sites/jifee.html#embed` (portal header shows the title) |
| JIFEE light version for slower devices (the first model) | `sites/jifee-light.html` | from the link at the bottom of the JIFEE panel |
| NINSO AirRob + T-sort + seeding, layout V25 | `sites/ninso.html` | as is (keeps its own layout switch) |
| NINSO previous layout V21 | `sites/ninso-v21.html` | from the current model's layout switch |
| AD Trends wheel sorter | `sites/ad-trends.html` | `sites/ad-trends.html#embed` |
| Watsons putwall (72 totes in 5 walls, 2 lanes, 2 lifts, 4 shuttles) | `sites/watsons.html` | `sites/watsons.html#embed` |
| GDEX putwall (72 crates in 5 walls on rolling trolleys, 2 lanes, 2 lifts, 8 level shuttles; from site photos and video, sizes are estimates) | `sites/gdex.html` | `sites/gdex.html#embed` |
| Elgini wheel sorter (A01–A04 + ERR, roll cages ≈ 1,750 high; Option 1 planned conveyor, cross belts and packing rows to the Option 1 drawing) | `sites/elgini.html` | `sites/elgini.html#embed` |
| SNT, one building: wheel sorter (20 chutes + reject), Tsort + 3D sorter (22 m deck, 58 chutes, 4 units × 40 baskets), AIRROB (drawing P240094-A-V13: 3 rack rows × 5,760, 322 cells, 2 AIRROB, 5 floorbots), pallet racking; from the building layout, site photos and a Tsort video (two loading spots per station, edge lanes out, middle lane back, cartons under the chutes), heights are estimates | `sites/snt.html` | `sites/snt.html#embed` |
| Jaya Grocer AIRROB (drawing P250077-A-V19 and photos of the empty building: whole building, 3 rack rows, 1,728 cells, 2 AIRROB, 8 floorbots, 1 workstation; robot speeds, magic carpets and hand-over points from the technical specification of 25 Dec 2026) | `sites/jaya-grocer.html` | `sites/jaya-grocer.html#embed` |
| Showroom planner (own office, drawing Office Layout V5.1 and photos of 24 Dec 2026): machines, boxes, chairs and shelf can be moved; gaps in mm, clash checks, five drawing options. Source and how to rebuild: `src/showroom/README.md` | `sites/showroom.html` | `sites/showroom.html#embed` |

## Realistic look

AD Trends, Elgini, Watsons, GDEX, Jaya Grocer, SNT and Ninso (V25, V21) use a shared kit, `sites/real/kit.js`, with a small
folder per site in `sites/real/<id>/`:

- `kit.js` + `parts.glb`: rounded edges, real materials, swivel wheels, parcels, people, and automatic quality steps on slow devices.
- `floor.jpg`, `env.hdr`, `ao.bin`, `meta.json` (and `hall.glb` where the hall is modelled): floor light and shadows,
  reflections, contact shading and hall, baked in Blender from that page's own geometry. **If a page's fixed geometry or
  its layout changes, bake these again**; contact shading that no longer fits is skipped, not shown wrong.
- Jaya Grocer's `hall.glb` is the real building (low bay, high bay, shutters, louvres, cold room, toilet), modelled in Blender from drawing V19
  and the site photos. Walls, roof and low ceiling open up when the camera stands outside them. Its light version loads the same hall.
- **SNT 3D sorter:** four units after photos and a video of unit 01 and the SNT installation photos (24 Dec 2026): racks of 4 × 5 tilted baskets on
  both sides of an aisle, one mast on rails with an orange scoop that goes to the basket, turns and tips; cabinet, number panel, emergency stop
  and touchscreen at the far end; unit 04 is the west one. Sizes are estimates. The code is in one block, `D3` in `sites/snt.html`.
- **SNT:** floor, hall (walls, roof, trusses, columns: light per point in `ao.bin`, keys starting with `H`) and reflections are baked.
- **Ninso V25:** sky light on the floor and the yard is baked; the sun is live, so moving robots and people throw shadows.
  V21 (the previous layout) uses the kit without baking.
- **Elgini:** the bay around the line (shelving, tubs, coolers, windows, shutter), the all-wheel sorter deck, white wall-side cages and black
  mailers follow the gantry-camera video of 23 Dec 2026; the Site camera view repeats that picture. Baked like SNT. What stands where
  Option 1 is planned is in the group `NOW`, hidden while Option 1 is shown.
- **Watsons:** hall, open-top walls, platforms, tote labels and the inside (a lift tray per lane, a belt shuttle per level) follow the site photos
  and video of 24 Dec 2026. Baked like SNT. Kept tidy on purpose: two people, no loose cartons or rubbish.
- **Bake again** (SNT, Elgini, Watsons, Ninso): in `tools/`, `python3 cap.py <id> <work>` (reads the page's geometry, needs Playwright and
  three@0.160.0), `python3 bake.py <id> <work> <work>/out 0.7 floor,hall,ao,env` (`yard,floor` for Ninso; `pip install bpy`, 10 to 20 minutes),
  then `python3 finish.py <id> <work> <work>/out 4096`. Light settings are in `bake_sites.json`.
- `sites/<id>-light.html` is the model before this change, linked at the bottom of the panel for slower devices.
- JIFEE has its own full Blender model in `sites/jifee/`.

The models are pages that load three.js 0.160.0 from cdn.jsdelivr.net. They use the shared
`/fonts/fonts.css`; their localStorage keys start with `s3d_`.

## Access

No backend of its own. After the shared Google sign-in (`fl_auth`), the page asks the control centre's `myPortals`
whether this person may open portal key `3d-simulation` (control-centre admins always may). Who can open it is set in
Settings → Access once the `3d-simulation` column exists in the Access tab of the Forwardlog Admin Portal sheet.

The repo is public, so the model files themselves can be opened by anyone who has a direct link to them; the sign-in
only guards the portal page.

## Add or update a model

1. Put the model page in `sites/<id>.html` and a 960 × 540 picture in `img/<id>.jpg`.
2. In `src/page.js`, set that site's entry in `SITES` to `status: 'ready'` with `model` and `img`.
3. `python3 src/build.py` (takes the shared base styles, FL-WIDE v1, FL-LOADER v2 and the control-centre API URL
   from `../index.html`) and commit `index.html` with the sources.
