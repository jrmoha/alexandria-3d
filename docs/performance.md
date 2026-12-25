# Performance

Measured 2026-12-25 on Mostafa's machine, in Chrome with the development server.

| | Target | Measured |
|---|---|---|
| Frame rate | 60 fps at 1080p | about 60 fps in all 96 views, at 2880 x 1382 (more pixels than 1080p) |
| Draw calls | under 200 | 158 at most |
| Triangles | none set | 1.48 million at most |
| Code download | none set | 406 kB gzipped, plus 23 kB of map data and the fonts |

**How:** 12 places, 4 directions each, at 10:00 and 21:00. Each view was timed for 0.4 seconds.

**Limits:** the browser never goes above 60 fps here, so this doesn't show how much room is left. Slower computers were not tested.
