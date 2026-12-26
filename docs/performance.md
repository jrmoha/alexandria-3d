# Performance

Measured 2026-12-26 on Mostafa's machine, in Chrome with the development server.

| | Target | After Y3, without people and cars | After R6, with people and cars |
|---|---|---|---|
| Frame rate | 60 fps at 1080p | about 60 fps in all 200 views, with one short hiccup (53.9 fps) that didn't come back in three longer timings, at 2880 x 1382 (more pixels than 1080p) | the same |
| Draw calls | under 200 | 181 at most | 191 |
| Triangles | none set | 2.77 million at most | 1.34 million |
| Download | none set | 449 kB of code and 25 kB of map data, both gzipped, 2 MB of surfaces, and the fonts | 416 kB and 25 kB |

**How:** 25 places (including the station, the cathedral, the Cecil, Omar Effendi, the food row, Alexa Tower and the side streets), 4 directions each, at 10:00 and 21:00. Each view was timed for 0.22 seconds.

**Detail distance:** window frames, shutters and railings are 3D up to 62 m away, and the smallest supports up to 40 m. Beyond that the same windows are painted on the wall. The plan said 120 m, but that went over 200 draw calls.

**Limits:** the browser never goes above 60 fps here, so this doesn't show how much room is left. Slower computers were not tested.

**Battery:** below 20% battery, Chrome holds every page at 30 fps, even an empty one. Measure with the charger connected.
