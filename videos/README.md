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

Rules for the content: no client names (signs in the 3D models are changed while filming) and no other company names, design figures only,
no results from site tests.

## Change a text or a specification

Texts and specifications are in `src/films.js`; the page and the videos both use it.

1. Page only: `python3 src/build.py` (needs node and ffprobe).
2. Videos: the tools are in `src/film/`. Work in an empty folder that holds copies of `src/film/*`, `src/films.js`, `/logo.png` and
   `/fonts/montserrat-latin-*00-normal.woff2` (in `fonts/`). Needs Playwright, Chrome, ffmpeg, scipy, soundfile and three@0.160.0 (`THREE_DIR`).
   Serve the repository on port 8123 and the work folder on port 8124. Run the scripts from this folder's copies with `REPO` pointing here.
   - `film.py film w1,w2,...` films the 3D models, one picture per frame, into `fr/` (shots are in `shots.py`; about 2 s per frame)
   - `enc.py wheel putwall tsort airrob intro end` adds titles and specifications and encodes each part
   - `join.py` joins the parts, adds the music (made by `music.py`) and writes the MP4 files here; `poster.py` makes the cover pictures

Each MP4 stays under GitHub's 100 MB file limit. Every new version stays in the repository history, so publish videos once they are final.
