# Performance

Measured 2026-12-27 on Mostafa's machine, in Chrome with the development server.

| | Target | After CC2 (the map 333 m wider to the east, with its landmarks), without people and cars | After R6, with people and cars |
|---|---|---|---|
| Frame rate | 60 fps at 1080p | 60 fps in the five heaviest views, timed for 2.5 seconds each, at 2880 x 1382 (more pixels than 1080p) | the same |
| Draw calls | under 200 | 179 at most | 191 |
| Triangles | none set | 6.28 million at most | 1.34 million |
| Download | none set | 464 kB of code and 65 kB of map data, both gzipped, 2 MB of surfaces, and the fonts | 416 kB and 25 kB |

**How:** 115 places along the streets all over the map, 3 directions each, at 10:00. After each jump the script waits until the nearby details are swapped in, and only then counts draw calls.

**Names:** every sign and street name is printed into one picture when the map loads and drawn in one call. Only the 10 nearest are live text, which stays sharp up close. Before, the 40 nearest took up to 48 calls and all others were blank.

**Far things:** at street level, landmark models farther than 280 m and small boxes such as curbs and ledges farther than 260 m are not drawn. The wider map took 196 draw calls before this.

**Loading:** the built app works for about 1.9 seconds before it shows the street. The smaller map published before took 1.8 seconds.

**Detail distance:** window frames, shutters and railings are 3D up to 54 m away, and the smallest supports up to 40 m. Beyond that the same windows are painted on the wall. The plan said 120 m, but that went over 200 draw calls.

**Limits:** the browser never goes above 60 fps here, so this doesn't show how much room is left. Slower computers were not tested.

**Battery:** below 20% battery, Chrome holds every page at 30 fps, even an empty one. Measure with the charger connected.

## With Google's outlines, 2026-12-29

The same 100 places on the streets, 3 directions each, on the old and the new map (decision 008). Chrome, development server, 3840 x 1396 pixels, no people or cars.

| | Before | After |
|---|---|---|
| Buildings | 873 | 984 |
| Draw calls, at most | 185 | 185 |
| Triangles, at most | 6.43 million | 6.61 million |
| Frame rate in the 5 heaviest views | 60 fps | 60 fps |

## One command, 2026-12-30

`npm run perf` measures the built app at 1920 x 1080, at 10:00, with everything standing still. It visits 115 places at equal distances along the streets, 3 directions each, and waits until the nearby details are swapped in before it counts. The counts include the shadows. It fails over 200 draw calls or 8 million triangles. `--draw-calls 100` or `--triangles 5000000` sets a stricter limit for one run. Frame rate is only printed.

| | Before | With trees in tiles |
|---|---|---|
| Draw calls, at most | 170 | 182 |
| Triangles, at most | 8.59 million | 6.49 million |
| Frame rate in the 5 heaviest views | 60 fps | 60 fps |
| Download | 2.60 MB | 2.60 MB |

**Trees:** the campus trees took the map over the limit, because all 395 trees were one mesh and were always drawn. They are now drawn in tiles of 130 m, and the ones out of sight are skipped. Tiles of 90 m took 191 draw calls for the same number of triangles, and tiles of 180 m took 180 for 6.73 million.

## Which materials stay cheap, 2026-12-30

Everything you can walk up to uses `MeshStandardMaterial`, made by `surfaceOf()` in `src/scene/materials.ts`, `createBuildingMaterial()` or `createShopMaterial()`. It costs more per pixel, but no extra draw calls. These keep a cheaper one on purpose:

| What | Material | Why |
|---|---|---|
| Trees and palms | Lambert | Leaves are dull, and they are a large share of the triangles |
| Water tanks and dishes on roofs | Lambert | Small, and always seen from the street far below |
| The fort across the bay, and the gulls | Lambert | Always far away |
| Sea | Lambert | Works out its own mirror image and glitter |
| Lamp bulbs and headlights | Basic | They are lights, so nothing shines on them |
| Printed names | Basic | Flat letters that must stay readable at any hour |

The Lambert ones still take their light from the sky map, because three.js gives it to them too.

## Two shadow pictures, 2026-12-30

The sun has a sharp shadow picture that reaches about 40 m ahead of you, 28 m to the sides and 14 m behind before it fades (80 m wide, 4096 pixels, about 2 cm each) and a softer one beyond it (150 m wide, 2048 pixels, about 7 cm each). See `src/scene/sunShadows.ts`.

| | One picture | Two pictures |
|---|---|---|
| Draw calls, at most | 182 | 183 |
| Triangles, at most | 6.49 million | 6.83 million |
| Frame rate in the 5 heaviest views | 60 fps | 60 fps |
| Graphics memory for shadows, calculated | 34 MB | 168 MB |

- **Only one is drawn per frame:** the far one in one of every four frames, the near one in the others. So a moving shadow can be one frame late close by, and three frames late far away.
- **Railings** cast a shadow in the near picture only. All the nearby ones are copied into one mesh per kind. With one per map tile, the corner at -210, 20 took 201 draw calls at 17:30. Now it takes 189.
- **4096 pixels are needed:** with 3072 the upright bars of the railings vanish from their shadows.
- **`npm run perf`** counts the heaviest frame of the last 0.3 seconds, because frames now differ. It still measures only at 10:00 and in 3 directions, so other hours can take a few more calls.

## After C3: the building kit on Saad Zaghloul Street

| | Before | After |
|---|---|---|
| Draw calls, at most | 183 | 184 |
| Triangles, at most | 6.83 million | 6.90 million |
| Frame rate in the 5 heaviest views | 60 fps | 60 fps |
| Download | 2.60 MB | 5.41 MB |

- **Download:** the kit is 2.8 MB, and every visitor gets it, also those who never walk down this street. There is no limit for this. D2 changed that, see below.
- **Detail distance:** the kit is always 3D. Up to 20 m away a piece is drawn in full, or 13 m for shutters. Beyond that it is a simple version.
- **One draw call** for all pieces, and one for their shadows. This needs the browser extension `WEBGL_multi_draw`. Without it all pieces are one mesh, always in full: 0.4 million more triangles in `photo-4`, and no extra draw calls. Since D1 that mesh is the simple version, see below. That was tested by switching the extension off in Chromium, not in another browser.

**After C4, wear and dirt:** 186 draw calls and 6.91 million triangles at most, 60 fps in the 5 heaviest views, 5.42 MB. The marks are one draw call and the cables another. Both are always drawn when the street is in view.

## After D1: the kit on all of Saad Zaghloul Street

| | Before | After |
|---|---|---|
| Walls with the kit | 6 | 40 |
| Draw calls, at most | 186 | 186 |
| Triangles, at most | 6.91 million | 7.07 million |
| Frame rate in the 5 heaviest views | 60 fps | 60 fps |
| Download | 5.42 MB | 5.61 MB |

- **Shadows of the kit** are now left out piece by piece when they are out of view, like the pieces themselves. As one mesh they were always drawn in full, which took 0.3 million triangles more.
- **Without `WEBGL_multi_draw`** all pieces are one mesh, now always the simple version. In full, the longer street would have gone over the limit. Measured with the extension switched off in Chromium: 187 draw calls and 7.48 million triangles at most, 60 fps.
- **Download:** the new single balcony is 0.2 MB. The kit is 2.99 MB now, and its limit is 3 MB.

## After D2: the kit is loaded near its street

| | Before | After |
|---|---|---|
| Download where the map opens | 5.61 MB | 2.64 MB |
| Download after a walk to Saad Zaghloul Street | 5.61 MB | 5.62 MB |
| Draw calls and triangles, at most | 186 and 7.07 million | the same |

- **When:** the kit is loaded within 65 m of a house that uses it (70 m before L2, which brought it to the back of Omar Effendi, 68 m from where the map opens), or from more than 20 m above the ground, as in the view `above`.
- **Until then** plain boxes stand in for the pieces, in one draw call, with the map's older railings and shutters in front of them close by. They also stay if the files can't be loaded. Rain marks and cables don't need the files.
- **The change** waits until the graphics card is ready. With the files held back until the camera stood on the street, the longest frame was 23 ms.
- **`npm run perf`** also opens the map as a visitor does. It fails over 2.7 MB, if a kit file is loaded there, or if one is still missing 20 seconds after going to the street.

## After D3: Nabi Daniel Street

| | After D2 | After D3 |
|---|---|---|
| Draw calls, at most | 186 | 186 |
| Triangles, at most | 7.07 million | 7.34 million |
| Download at the start | 2.64 MB | 2.64 MB |
| Frame rate in the 5 heaviest views | 54 to 60 fps | 60 fps |

The nearest wall with the kit is 85 m from where the map opens, so nothing of the kit is loaded there. Another run, with a busy browser page beside it, gave 50 to 60 fps.

## After D4: two more side streets

| | After D3 | After D4 |
|---|---|---|
| Draw calls, at most | 186 | 185 |
| Triangles, at most | 7.34 million | 7.45 million |
| Download at the start | 2.64 MB | 2.64 MB |
| Frame rate in the 5 heaviest views | 60 fps | 60 fps |

About half a million triangles are left before the limit of 8 million, so another street needs a saving first or a look at `npm run perf` early on.

## Every place from all sides, 2026-12-31

`npm run perf` used to look 3 ways at each place, at 10:00 only, and missed the worst view. Now it looks 9 ways, every 40 degrees, at all 115 places by day. The 12 heaviest places are counted again at 22:00, when light from shops is drawn too. It prints the most draw calls and triangles by day and at night, each with the place and the direction, and fails if any of them is over the limit. It takes just under 3 minutes on battery power. Since batch M it looks closer at night, see "After M2".

The same scene, measured both ways:

| | 3 directions, by day | 9 directions, by day | 9 directions, at night |
|---|---|---|---|
| Draw calls, at most | 186 | 191 | 192 |
| Triangles, at most | 7.48 million | 7.60 million | 7.61 million |

- **The worst view for draw calls** is at -40, 466 looking north-east. In the old 3 directions that place showed at most 157, so counting only the heaviest places again would have missed it too.
- **The numbers in the tables above** come from 3 directions, so the true ones were a few draw calls higher.
- **Speed:** a page waits 0.6 seconds after a jump to another place, and at least 0.3 seconds after a turn. In 189 views, waiting 0.9 seconds after a turn gave exactly the same counts.
- **Not covered:** places between the 115, and hours other than 10:00 and 22:00.
- **Frame rate** depends on what else the computer does: one run on battery power gave 34 to 46 fps, and the next one 60 fps in the same views.

## After L1: balconies far away, 2027-01-01

From 120 m, a balcony of the kit has 180 to 306 triangles, and before that 636 to 1,268. Counted in the same views, in the built app, from 709, -99:

| Looking | Before | After |
|---|---|---|
| west (90 degrees) | 7,600,204 | 7,355,836 |
| south-west (120 degrees) | 7,830,584 | 7,586,216 |

- **Between the directions:** `npm run perf` looks every 40 degrees, and the heaviest view of this place lies between two of them. So its 7.71 million before L1 was about 0.12 million too low.
- **No draw call more,** because the far versions are in the same batch. Browsers without `WEBGL_multi_draw` don't use them.

**After L2, L3 and L4, the other side of the corner houses:** 113 more walls have the kit, and the heaviest view, at 709, -99, went from 7.59 to 7.84 million triangles (7.73 after L2, 7.86 after L3).
- **Roof edges and window heads from 120 m:** the eight blocks of a roof edge become one band, a little darker, and the faces against the wall are left out. That saved more than the 35 walls of L4 cost.
- **Without `WEBGL_multi_draw`** there are no far versions, and all pieces are always drawn. With the extension switched off in Chromium: 187 draw calls and 9.74 million triangles at -40, 466 looking north-east. It was 8.19 million before batch L, so those browsers were over the limit of 8 million already. `npm run perf` didn't see this until M2, because its browser has the extension.

**After M1, browsers without `WEBGL_multi_draw`:** the kit takes at most ten draw calls there, see `src/scene/kit/inParts.ts`. Counted with the extension switched off in Chromium: all 115 places every 40°, then the 25 heaviest every 10°, by day and at night.

| | Before M1 | After M1 |
|---|---|---|
| Triangles, at most | 10.58 million, at 100, 400 | 7.88 million, at -150, 40 |
| Draw calls, at most | 190 | 197, at 325, 395 |
| At 709, -99 | 8.96 million | 7.84 million, 169 calls |
| At -40, 466 | 9.76 million, 190 calls | 6.95 million, 196 calls |

- The 9.74 million measured in L4 was too low, because only two places were looked at. The numbers before M1 come from 12 places.
- **How:** the pieces lie in one list with neighbors beside each other, in 256 groups. Right before drawing, the groups in view are joined to at most six runs, and the ones in the near shadow picture to at most four. The gaps that add the fewest triangles are closed first. A group uses the far versions once all of it is more than 120 m away. The exception is a far group that is joined to a near one, which is drawn like the near one. Which ones those are changes as you turn.
- **Tried and dropped:** fixed parts that three.js leaves out by itself. 64 parts gave 8.10 million at -150, 40, and more parts went over 200 draw calls.

**After M2, `npm run perf` sees the heaviest view:** at night it looks every 10 degrees at the 12 heaviest places, and then counts there again with the extension switched off. The command fails if any of the three rounds is over a limit.

| | Draw calls, at most | Triangles, at most |
|---|---|---|
| By day, every 40 degrees | 191 | 7.71 million |
| At night, every 10 degrees | 192 | 7.84 million, at 709, -99 |
| The same places without `WEBGL_multi_draw` | 197 | 7.84 million, at 709, -99 |

- **Without the extension** only the views are counted that take more than 80% of a limit with it: 123 of 432. The others are far from any limit, and counting all 432 gave the same two maximums.
- **What it still misses:** the 12 places are the heaviest ones with the extension. Without it the heaviest view is at -150, 40, with 7.88 million, and that place isn't among them. So keep 0.05 million free there. With the extension, places outside the 12 are only seen by day and every 40 degrees.
- **Time:** 256 seconds on average, 52 more than before (65 and 40 in two rounds), and a few more for the build before it. Counting uses pictures of 960 x 540, which give the same counts. Frame rates are still timed at 1920 x 1080.

**After M3, lighter shapes from 120 m:** the heaviest view, at 709, -99, went from 7.84 to 7.77 million triangles. Without `WEBGL_multi_draw` the heaviest one, at -150, 40, went from 7.88 to 7.85 million.

| Triangles of one piece from 120 m | Before | After |
|---|---|---|
| Air conditioner, outdoor and in a window | 120 and 48 | 24 and 12 |
| Door | 192 | 46 |
| Stone balcony, straight and curved | 306 and 280 | 266 and 238 |
| Window head, flat, arched and triangular | 50, 123 and 37 | 40, 113 and 35 |

- **Checked** from 117 and 123 m, at 23 spots where a piece is in plain view: at most 50 of 1.44 million pixels change by more than 2%.

**After M4, the corners behind the second corner:** 27 more walls have the kit. The heaviest view, at 709, -99 at night, went from 7.77 to 7.81 million triangles, with 192 draw calls at most as before. Without `WEBGL_multi_draw`, `npm run perf` finds 197 draw calls and 7.90 million triangles at most. A count of its own at -150, 40, which that command doesn't look at without the extension, gives 7.92 million.
- **Plain boxes** of all fronts were at 74,974 of 75,000 before this, as `front.test.ts` counted them then. Boxes that are completely inside another one or inside their own house are now left out, see `inSight` in `src/scene/kit/front.ts`. With the new walls it is 74,983. Finding them takes about 75 ms at the start, measured in Node.
- **The map draws fewer:** that test counts without the shops, and with buildings that are drawn in another way. The map itself has about 73,400.

**After N2 and N3, balconies that gave way and the last 20 corner walls:** the heaviest view has 7.85 million triangles, with 192 draw calls at most as before. Without `WEBGL_multi_draw` it is 197 draw calls and 7.93 million triangles at most. `front.test.ts` now counts the plain boxes as the map draws them, with the shops: 73,035 of 75,000.
