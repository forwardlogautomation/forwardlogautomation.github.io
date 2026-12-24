# System Videos

forwardlogautomation.github.io/videos/ : introduction videos of our systems for client meetings. The page is public (no sign-in), so
clients can open it from a link. `#wheel`, `#putwall`, `#tsort`, `#airrob` and `#all` open one video directly.

| File | Video | Length |
|---|---|---|
| `all-systems.mp4` | all four systems in one | 2:55 |
| `wheel-sorter.mp4` | Wheel Sorter | 0:45 |
| `automatic-putwall.mp4` | Automatic Putwall | 0:45 |
| `t-sort-3d-sorter.mp4` | T-Sort + 3D Sorter | 0:46 |
| `airrob.mp4` | AIRROB | 0:46 |

Rules for the content: no client names (signs in the 3D models are changed while exporting) and no other company names, design figures only,
no results from site tests.

## Change a text or a specification

Texts and specifications are in `src/films.js`; the page and the videos both use it.

1. Page only: `python3 src/build.py` (needs node and ffprobe).
2. Videos: the tools are in `src/film/`. The pictures are rendered in Blender (real light, realistic workers) from the site models in
   `/3d-simulation/sites/`, so the equipment and its movement are the same as in the simulators.

   Work in an empty folder (`WORK`) that holds `films.js`, `/logo.png` (as `logo.png`), `/fonts/montserrat-latin-*00-normal.woff2` (in `fonts/`),
   and copies of `src/film/*`. Needs Python with `bpy` (Blender 5), `opencv-python`, `OpenEXR`, `opencolorio`, `playwright`, `scipy`, `soundfile`,
   plus Chrome, ffmpeg, gcc and three@0.160.0 (`THREE_DIR`). Set `REPO` to this repository and `BLENDER_OCIO` to Blender's `colormanagement/config.ocio`.
   Build the pixel mover once: `gcc -O3 -march=native -ffast-math -shared -fPIC splat.c -o splat.so -lm`.
   Serve the repository on port 8123 and the work folder on port 8124.

   The workers are avatars and motion clips from Microsoft Rocketbox (MIT licence, github.com/microsoft/Microsoft-Rocketbox): put each avatar's FBX
   and textures (as PNG) in `av/<name>/` and the clips in `an/<clip>.fbx`; the names are in `shots3d.py` and `people.py`.

   - `export.py w1 w2 ...` takes a shot out of the simulator: shapes, materials and the movement of every part (`shots.py`: which site and when)
   - `meta.py` once, then `rend.py w1` renders the shot (hall, light, camera and workers are in `shots3d.py`). It draws the still set once and then
     only the parts that move, every 2nd or 3rd picture (`STEP`). On a computer with two cores and no graphics card a shot takes about 15 to 25 minutes.
   - `finish.py w1` puts the moving parts on the set, fills the pictures in between and adds camera movement, light and colour: 24 pictures a second, in `fr24/`
   - `enc.py wheel putwall tsort airrob intro end` adds titles and specifications and encodes each part
   - `join.py` joins the parts, adds the music (made by `music.py`) and writes the MP4 files here; `poster.py` makes the cover pictures

Each MP4 stays under GitHub's 100 MB file limit. Every new version stays in the repository history, so publish videos once they are final.
