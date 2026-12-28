# Alexandria 3D: Claude Code handoff

Status: section 3 (architecture) approved by Mostafa on 2026-12-25.

## 1. Goal

A browser app where you walk in first person around Raml Station, Alexandria. Streets, footprints and names come from OpenStreetMap. The look is stylized low-poly. It is a fun personal project, so choose the simpler option when two options work.

**Version 1 includes**
- Walking and running with mouse and keyboard, with building collision
- Buildings, streets, squares, trees, coastline
- Moving sea and moving tram
- Day and night
- Minimap
- Arabic street names and shop signs

**Version 1 excludes**
- Phone support, multiplayer, accounts, any backend
- Photos of real buildings as textures (repeating CC0 surfaces are allowed, see docs/decisions/003-real-facades.md, and so is one pilot scan, see docs/decisions/007-scan-pilot.md), building interiors, terrain height
- Areas outside the box below

**Area:** south 31.196, west 29.897, north 31.2025, east 29.9082 (about 1070 x 720 m). It grew on 2026-12-26 and 2026-12-27, see docs/decisions/005-larger-map.md and 006-map-east.md.

## 2. What we know and don't know

| Item | Status |
|---|---|
| Streets, Arabic names, footprints near Raml | Seen on the OSM map, look dense |
| Exact building count, floor counts, heights | Unknown until the export is audited (T0.2) |
| Tram line | Mapped, but part is drawn dashed east of the station, so it may be tagged as under construction |
| Library versions in section 3 | Installed together, type-checked and built on Node 22.24 |
| Arabic text drawn correctly in 3D | Library documents support, not yet seen on screen (T0.3) |

**Top risks**
1. Missing or broken footprints. Handled by an audit before building anything.
2. Slow rendering from too many separate objects. Handled by merging geometry per tile and capping labels.
3. Scope growth. Handled by the exclusion list above.

## 3. Architecture

Two parts: an offline script that turns OSM data into clean JSON, and a static web app that draws it.

```
data/raw/raml.geojson ──> scripts/build-area.ts ──> public/data/raml.json ──> web app
data/overrides.json   ──┘
```

### Stack

| Package | Version tested | Used for |
|---|---|---|
| vite, @vitejs/plugin-react | 8.4.6, 6.4.0 | Dev server and build |
| typescript | 7.1.2 | Strict mode |
| react, react-dom | 19.3.1 | UI and scene tree |
| three | 0.188.0 | 3D engine |
| @react-three/fiber | 9.8.2 | Three.js in React |
| @react-three/drei | 10.7.9 | Mouse look, text, sky |
| zustand | 5.1.1 | App state |
| zod | 4.6.7 | Checks the data file shape |
| flatbush | 4.10.0 | Fast "what is near me" lookup |
| @fontsource/cairo | 5.3.1 | Arabic and Latin font files |
| vitest, tsx | 5.1.2, 4.23.16 | Tests, running the script |

The tested bundle was about 357 kB gzipped before app code.

### Folders

```
data/raw/            OSM export, never edited by hand
data/overrides.json  manual fixes keyed by OSM id
scripts/             build-area.ts, audit.ts
src/shared/          zod schema, projection, geometry helpers (no React, no Three.js)
src/scene/           Buildings, Streets, Ground, Sea, Tram, Trees, Labels, Lighting
src/player/          controls, collision, where a map jump lands
src/ui/              Minimap, LargeMap, Clock, StartScreen, Attribution
src/state/           zustand store
docs/decisions/      one short file per decision
```

`scripts/` and `src/` may both import `src/shared/`. `src/shared/` imports neither.

### Coordinates

- Origin: 31.2003 N, 29.8998 E. Units are meters.
- x is east, y is up, z is south (north is negative z).
- Raw latitude and longitude never reach the web app.

### Data contract (`public/data/raml.json`)

```ts
type Pt = [x: number, z: number];

type Area = {
  version: 1;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  spawn: { at: Pt; headingDeg: number };
  buildings: {
    id: string; outer: Pt[]; holes: Pt[][];
    height: number; heightSource: 'tag' | 'levels' | 'override' | 'satellite' | 'generated';
    color: number; name?: string;
  }[];
  streets: { id: string; line: Pt[]; width: number; kind: 'major' | 'minor' | 'foot'; name?: string }[];
  greens: { id: string; outer: Pt[]; holes: Pt[][] }[];
  squares: { id: string; outer: Pt[]; holes: Pt[][] }[];
  sea: Pt[][];
  tram: { line: Pt[]; second: Pt[] | null } | null; // the track the tram runs on, and the one beside it
  trees: Pt[];
  places: { id: string; at: Pt; name: string; kind: string }[];
};
```

### Data rules

- **Height:** override, then `height` tag, then `building:levels` x 3.2 m, then a generated 5 to 10 floors. The generated value comes from a hash of the OSM id, so it stays the same on every build.
- **Names:** `name:ar`, then `name`.
- **Clipping:** Overpass returns whole ways, so clip lines and polygons to the bounds.
- **Sea:** OSM coastlines have land on the left and water on the right of their direction. Clip the line to the bounds and close it on the water side.
- **Bad shapes:** drop footprints under 4 m² or that self-intersect, and list them in the audit.

### Decisions

| Decision | Chosen | Rejected | Reversible |
|---|---|---|---|
| 3D library | React Three Fiber | Plain Three.js: more manual setup. Babylon.js: fewer examples | Hard |
| Collision | 2D circle against footprint edges, found through flatbush | Physics engine: ground is flat and nothing falls, so it adds weight for no gain | Easy |
| Data loading | Prebuilt JSON file | Live Overpass calls: slow, and the public server failed when tried | Easy |
| Building drawing | Walls and roofs merged per 180 m tile, vertex colors | One mesh per building: too many draw calls | Easy |
| Windows | Pattern drawn in the wall shader from meters along the wall. The same shader lights them at night | Textures: more files. Real geometry: too heavy | Easy |
| Minimap | SVG from the same JSON | Second 3D camera: draws the scene twice | Easy |
| Expansion | One JSON per area, same contract | Building tile streaming now: not needed at 500 m | Easy |

### Rendering rules

- Target 60 fps at 1080p on Mostafa's machine and under 200 draw calls.
- Per-frame values (player position, tram position, time) are changed through refs in `useFrame`. Never call React `setState` or cause a store re-render every frame.
- One shadow-casting light. Its shadow box follows the player and snaps to whole shadow pixels to stop flicker.
- Show only the 40 nearest labels, from a reused pool.
- Load fonts from local `.woff` files. The text library can't read `.woff2`. The Arabic file has no Latin letters, so choose the file by script and split mixed names. Missing letters otherwise trigger a download from an outside server.

### Player

Eye height 1.7 m, body radius 0.35 m, walk 3.5 m/s, run 7 m/s. Split long frames into small steps so the player can't pass through walls. Slide along walls. Block the sea and the area edge. Spawn in Saad Zaghloul Square, facing the sea.

## 4. Get the data (Mostafa, before T0.1)

Open https://overpass-turbo.eu, run this query, then Export > GeoJSON. Save it as `data/raw/raml.geojson`. It replaces the earlier query, which had no shops, trees or tram stops. `npm run osm` now does the same thing without the website.

```
[out:json][timeout:90][bbox:31.196,29.897,31.2025,29.9082];
(
  nwr["building"];
  nwr["building:part"];
  way["highway"];
  nwr["railway"];
  nwr["leisure"];
  nwr["place"="square"];
  nwr["natural"];
  nwr["landuse"="grass"];
  nwr["historic"];
  nwr["tourism"];
  nwr["amenity"];
  nwr["shop"];
);
out geom;
```

## 5. Tasks

One branch per task. To roll back, revert that branch. Stop at each **gate** and wait for Mostafa.

| ID | Task | Needs | Done when | Size |
|---|---|---|---|---|
| T0.1 | Project setup, strict TypeScript, tests, lint, CLAUDE.md | Data file | `dev`, `build`, `test` and `typecheck` all pass | S |
| T0.2 | Audit script | T0.1 | Prints counts of buildings, share with height or floors, broken shapes, named streets, shops, and every railway tag found | S |
| T0.3 | Arabic text check | T0.1 | Screenshot shows "محطة الرمل" joined and right to left, with no outside font request | S |
| **Gate A** | Review audit and screenshot | T0.2, T0.3 | Mostafa confirms the area is good enough | |
| T1.1 | Shared schema and projection | Gate A | Tests cover origin, axis directions and a known distance | S |
| T1.2 | Data build script | T1.1 | Output passes the schema, running twice gives identical files, tests cover clipping, sea side and height order | L |
| T2.1 | Ground, streets, squares, greens | T1.2 | Top-down screenshot matches OSM | M |
| T2.2 | Buildings with window pattern | T1.2 | Whole area draws, holes work, no inside-out walls | L |
| T2.3 | Walking and collision | T1.2 | Tests: no wall crossing at run speed or 10 fps, sliding works, spawn is clear | M |
| **Gate B** | First walk | T2.1 to T2.3 | Mostafa walks from the square to the Corniche and recognizes it | |
| T3.1 | Sea | Gate B | Waves move, no gap at the shore | S |
| T3.2 | Day and night | Gate B | Clock slider moves the sun, windows and street lamps light up at night | M |
| T3.3 | Street names and shop signs | Gate B | Names lie on streets, signs sit on the nearest wall within 15 m and face out, limit of 40 holds | M |
| T3.4 | Tram | Gate B | Tram follows the line smoothly, turns with it, stops at the station | M |
| T3.5 | Minimap | Gate B | Shows position and direction, north is up, no re-render per frame | S |
| T3.6 | Trees | Gate B | Drawn with one instanced mesh | S |
| T4.1 | Performance pass | T3.x | Targets in section 3 met, numbers written down | M |
| T4.2 | Start screen, controls help, attribution, deploy | T4.1 | Static site is live, "© OpenStreetMap contributors" always visible with a link | S |
| **Gate C** | Release | T4.2 | Mostafa approves | |

**Order:** T0 > T1 > T2 > T3 > T4. T2.1, T2.2 and T2.3 can run in parallel, and so can all T3 tasks.

**Tram fallback:** if the audit finds no usable line, add a hand-drawn one to `data/overrides.json`.

## 6. CLAUDE.md for the repo

```md
# Alexandria 3D
Read HANDOFF.md before any task. It holds the architecture, data contract and task list.

- Work on one task ID at a time. Don't touch files outside its scope.
- Investigate and give a short plan first. Write code after the plan is approved.
- Stop at gates A, B and C.
- Don't add packages, change the data contract or change a decision without asking.
- Never edit data/raw or public/data by hand. Fix data in overrides.json or the script.
- Never invent map data. If something is missing in OSM, report it.
- Don't copy geometry or images from Google Maps or Street View.
- No React state updates per frame. Use refs in useFrame.
- After each task: run typecheck, tests and build, attach a screenshot for visual work, then report PASS, FLAG or BLOCK against the "Done when" column.
```

## 7. Prompts

**First prompt**

```
Read HANDOFF.md fully. Don't write code yet.

1. Check that data/raw/raml.geojson exists and summarize the feature types and tags in it.
2. List anything in HANDOFF.md that the real data contradicts.
3. Give me a plan for T0.1, T0.2 and T0.3: files to create, commands, and how you will verify each one.

Wait for my approval before you start.
```

**Prompt for every later task**

```
Task: <ID> from HANDOFF.md section 5.

Read the task row, plus the architecture parts it touches. Look at the existing code first.
Then give me: files you will change, approach, edge cases, and tests. Wait for approval.

After approval: implement only this task, run typecheck, tests and build, take a screenshot if it is visual, and report PASS, FLAG or BLOCK against "Done when".
```

## 8. Later ideas

- Your own photos as facades around the square
- Blender models of the Cecil Hotel and the Saad Zaghloul statue
- Next area: the Corniche to the Bibliotheca
- Loading areas as you walk, once there is a second one
