# Performance

Measured 2026-12-26 on Mostafa's machine, in Chrome with the development server.

| | Target | After N3, without people and cars | After R6, with people and cars |
|---|---|---|---|
| Frame rate | 60 fps at 1080p | about 60 fps in all 96 views, at 2880 x 1382 (more pixels than 1080p) | the same |
| Draw calls | under 200 | 159 at most in the 96 views, 170 on Nabi Daniel Street | 191 |
| Triangles | none set | 2.53 million at most | 1.34 million |
| Download | none set | 447 kB of code and 25 kB of map data, both gzipped, 2 MB of surfaces, and the fonts | 416 kB and 25 kB |

**How:** 12 places, 4 directions each, at 10:00 and 21:00. Each view was timed for 0.3 seconds.

**Detail distance:** window frames, shutters and railings are 3D up to 62 m away, and the smallest supports up to 40 m. Beyond that the same windows are painted on the wall. The plan said 120 m, but that went over 200 draw calls.

**Limits:** the browser never goes above 60 fps here, so this doesn't show how much room is left. Slower computers were not tested.
