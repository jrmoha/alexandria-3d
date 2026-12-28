# Scan pilot: one real front inside Alexandria 3D

Status: pilot approved by Mostafa on 2026-12-28, including the use of his own scans of real streets. Each task still needs a short plan approved before code. Checked against commit `25ac719`.

## 1. Goal

Answer one question: does a phone scan of a real street look good enough inside the app to scan more of the city?

**Target:** the front of Le Metropole Hotel (`way/559460421`) that `?view=photo-1` looks at straight on, the one with the Trianon sign in the model. It is 31.9 m wide and 20 m high in the map. Its map corners (x, z) are `[73.52, -49.92]` and `[50.99, -72.44]`, which is wall 2 of the footprint, counting from 0. The building has other fronts of 33 to 39 m: don't film those.

**In scope:** film, train, load, place, compare.
**Out of scope:** more buildings, PBR, post-processing, night lighting for scans, changes to `raml.json`.

## 2. What was tested

| Item | Result |
|---|---|
| Spark 2.5.0 with this repo (Three.js 0.188) | Type-checks, builds, and draws test splats in the scene |
| Hiding behind buildings | Test splats placed inside the building weren't visible; in front of it they were |
| Download cost | Spark is a separate file of about 983 kB gzipped, loaded only when needed |
| Speed on the MacBook Air M4 | Not tested. S5 measures it |
| A real scan in the app | Not tested. That is the pilot |

## 3. Film it (Mostafa)

**When:** early on a Friday, after sunrise, when shops are closed and the street is empty. Bright shade or thin cloud is best. Write down the time.

**Practice first:** scan one shop front near home through all of section 4. It shows mistakes before you go to the square.

**Phone settings**
- Video, 4K, 30 fps, main 1x lens. No zoom, no wide lens, no HDR, no portrait mode.
- Lock focus and exposure.

**How to move**
- Face the wall and step sideways. Don't stand still and turn: the scan needs you to change position.
- Move slowly. Blurred frames ruin a scan.
- Go past both ends of the front and film around the corners.

| Pass | Distance | Aim |
|---|---|---|
| 1 | Across the street, whole height in view | Straight at the front |
| 2 | Same line | Tilted up at the upper floors |
| 3 | About 6 m, from the sidewalk | Shops and first floor |
| 4 | About 6 m | Diagonal, looking left on the way there and right on the way back |

**Also take**
- Two real measurements on the wall, for example a shop's width. A scan has no real size by itself.
- One normal photo from the `photo-1` spot.

**Safety and privacy:** stay off the road and the tram track. Don't film police, military or security posts, and stop if you're asked to. Avoid people, and blur faces and plates in the frames before training.

## 4. Train it on the Mac (Mostafa)

1. **Extract** 200 to 300 sharp frames across all passes, 1600 px on the long side. Delete blurred ones and any with people close to the camera.
2. **Find camera positions and train.** Pick one:

| Tool | Why | Note |
|---|---|---|
| 3D Splat App (Mac App Store) | Simplest. Free, runs on Apple chips, does both steps | Needs macOS 15.6 or newer |
| Spirula Studio | Free, open source, also takes frames out of video | Second choice |
| COLMAP, then Brush | Free, open source, most control | Most setup |

3. **Check** that at least 90% of the frames got a camera position. If not, film again with smaller steps.
4. **Limit** the scan to about 1 million splats. The Air has no fan, so keep it plugged in and close other apps.
5. **Clean** it in SuperSplat (superspl.at/editor): delete sky, floating blobs, people and everything behind the front. Keep the front and its sidewalk.
6. **Export** PLY, then convert:

```sh
npx @playcanvas/splat-transform metropole.ply metropole.spz
```

Keep the video, frames and PLY out of the repo. Only the final `.spz` goes in, as `public/scans/metropole.spz`. Target: under 20 MB.

## 5. Architecture

```
public/scans/metropole.spz ──┐
data/scans.json ─────────────┴──> src/scene/Scan.tsx (loads Spark on demand)
```

### `data/scans.json`

```ts
type Scan = {
  id: string;
  file: string;
  /** The same real points in the scan and on the map. At least 4, not all on one line. */
  pairs: { scan: [number, number, number]; map: [number, number, number] }[];
  /** Walls the scan replaces. A wall is its index in the building's outer ring. */
  hides: { building: string; walls: number[] }[];
  /** Time of day it was filmed. */
  hour: number;
};
```

### Rules

- **Placing:** a script computes one position, rotation and scale from `pairs` and prints the error in meters. Never place it by eye. Take map points from the footprint corners in `raml.json`. Get heights from the real measurements.
- **Collision:** stays on the existing footprint. The scan is only for looking.
- **Hiding:** hide only the scanned wall with its details, shops and signs. The other walls and the roof stay, or the hotel would be open on three sides. Everything comes back when the scan is off.
- **Where to hide:** `Scene.tsx` gets `dressed`, `signs` and `fronts` from `arrange()` and passes them to `Buildings`, `Shops`, `Details` and `Labels`. `Player.tsx` builds collision from `area.buildings` and also calls `arrange()` for street objects. So filter in `Scene.tsx` after `arrange()`, and leave `arrange()` and `area` unchanged. Walls are merged, so check how one wall can be left out. `ContactShade` and `StreetObjects` also draw near the wall and need a check.
- **Time of day:** light is fixed in a scan. While it is shown, the clock is locked to `hour`.
- **Loading:** import Spark with `import()`, only when a scan is on. If it fails to load, show the modeled building.
- **Switch:** off by default. `?scan=metropole` turns it on, and it works together with `?view=photo-1`.

### Decisions

| Decision | Chosen | Rejected | Reversible |
|---|---|---|---|
| Renderer | Spark on the current WebGL renderer | WebGPU: 8 files with custom shaders need rewriting | Easy |
| File format | `.spz` | `.ply`: much larger | Easy |
| Scan area | One front and its sidewalk | Whole square: too much before we know it works | Easy |
| Real images | Mostafa's own scans are allowed (approved) | Keeping the "no real photos" rule from decision 003 | Easy |

S1 writes these in `docs/decisions/007-scan-pilot.md`, notes the exception in decision 003, and links it from the "Never invent map data" rule in `CLAUDE.md`. Other people's photos stay for looking only.

## 6. Tasks

One branch per task. To roll back, revert the branch.

| ID | Task | Done when | Size |
|---|---|---|---|
| S0 | Remove or credit the real street photo in `docs/screenshots/` (`r3-kit.jpg` and `r5-square.jpg` are the same file) | No uncredited real photo remains | S |
| S1 | Add Spark 2.5.0 and `Scan.tsx`, tested with a small `.spz` | It shows with `?scan=`, and without it Spark is never downloaded | M |
| S2 | Placing script with tests | Tests recover a known position, rotation and scale. The report shows the error per point | M |
| **Gate 1** | The real scan file is ready | Mostafa adds `metropole.spz` and the point pairs | |
| S3 | Place the scan, hide the modeled wall, lock the clock | Average error under 0.3 m, nothing shows twice, collision tests still pass | L |
| S4 | Blend the edges: ground height, color and brightness next to the model | Mostafa sees no gap or step at the sidewalk | M |
| S5 | Measure and compare | fps, draw calls, load time and file size written in `docs/performance.md`, with three images: model, scan, real photo | S |
| **Gate 2** | Decide | See below | |

S1 and S2 don't need the scan, so they can be built before filming.

### Gate 2: go or stop

| Check | Go | Stop or change |
|---|---|---|
| Look at 5 to 15 m | Clearly closer to the real photo than the model | Upper floors or signs are a blur |
| Speed on the Air at 1080p | 50 fps or more after 10 minutes of use | Under 40 fps |
| Size | Under 20 MB | Over 40 MB |
| Work for one front | You would happily do it 10 more times | You wouldn't |

**If go:** scan the fronts around the square next, with streaming for larger scans.
**If stop:** use your own straightened photos as wall textures on the model, with PBR materials. That gives less depth, but day and night keep working.

## 7. Prompts for Claude Code

**First prompt**

```
Read PILOT.md, CLAUDE.md and docs/decisions/ fully. The pilot and the use of my own scans are approved. Don't write code yet.

1. Explain how wall 2 of way/559460421 can be left out of the scene, with its details, shops and signs, without changing collision. Name the files and functions.
2. List anything in PILOT.md that the code contradicts.
3. Give me a plan for S0, S1 and S2: files, tests, and how you will verify each one.

Wait for my approval. Then do S0, S1 and S2 one at a time, each on its own branch. After each: run typecheck, lint, tests and build, attach a screenshot if it is visual, and report PASS, FLAG or BLOCK against "Done when". Stop at Gate 1.
```

**When the scan is ready**

```
Task: S3 from PILOT.md. public/scans/metropole.spz and the point pairs in data/scans.json are in place.

Run the placing script first and show me the error per point. If the average is over 0.3 m, stop and tell me which point looks wrong.
Then give me your plan for hiding the wall and locking the clock. Wait for approval.
```

**After S3**

```
Task: S4, then S5 from PILOT.md. Plan each one first and wait for approval.
In S5 I will read the fps on my MacBook Air myself. Tell me exactly what to open and which number to send you. Don't estimate it.
Finish with the Gate 2 table filled in, and leave the decision to me.
```
