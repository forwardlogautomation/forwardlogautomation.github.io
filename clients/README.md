# Client logos

Square badges (144 × 144 px PNG) shown beside each project's name in the Sorting Report and 3D Simulation portals.
Both portals match a project to its file by name (`CLIENT_LOGOS` in each portal's `src/page.js`); a project with no
file here shows its initials instead.

| File | Client |
|---|---|
| `watsons.png` | Watsons |
| `elgini.png` | Elgini |
| `ad-trends.png` | AD Trends (Alain Delon) |
| `snt.png` | SNT Logistics |
| `jifee.png` | JIFEE |
| `jaya-grocer.png` | Jaya Grocer |
| `gdex.png` | GDEX |
| `ninso.png` | Ninso |

To add one: save a 144 × 144 PNG here, add a `[/name/i, 'file']` pair to `CLIENT_LOGOS` in both portals and rebuild them.
