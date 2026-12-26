# Performance

Measured 2026-12-26 on Mostafa's machine, in Chrome with the development server.

| | Target | After Q3, without people and cars | After R6, with people and cars |
|---|---|---|---|
| Frame rate | 60 fps at 1080p | about 60 fps in all 136 views, at 2880 x 1382 (more pixels than 1080p) | the same |
| Draw calls | under 200 | 168 at most | 191 |
| Triangles | none set | 2.73 million at most | 1.34 million |
| Download | none set | 449 kB of code and 25 kB of map data, both gzipped, 2 MB of surfaces, and the fonts | 416 kB and 25 kB |

**How:** 17 places (including the cathedral, the Cecil and Omar Effendi), 4 directions each, at 10:00 and 21:00. Each view was timed for 0.3 seconds.

**Detail distance:** window frames, shutters and railings are 3D up to 62 m away, and the smallest supports up to 40 m. Beyond that the same windows are painted on the wall. The plan said 120 m, but that went over 200 draw calls.

**Limits:** the browser never goes above 60 fps here, so this doesn't show how much room is left. Slower computers were not tested.

**After V1 to V3** (the food row, Alexa Tower and Safia Zaghloul Street), 160 views: 168 draw calls at most and 2.74 million triangles at most. The frame rate could not be measured, because Chrome was saving power at 14% battery and held even an empty page at 30 fps. Drawing one frame took the same time as before the change, in the same 68 views: 20.0 ms against 19.4 ms in the usual places, and 19.6 ms against 20.1 ms in the changed ones. 60 fps still has to be checked with the charger connected.
