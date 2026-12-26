# Performance

Measured 2026-12-27 on Mostafa's machine, in Chrome with the development server.

| | Target | After BB1 (printed sign names, Cinema Rio and QNB), without people and cars | After R6, with people and cars |
|---|---|---|---|
| Frame rate | 60 fps at 1080p | 60 fps in the five heaviest views, timed for 2.5 seconds each, at 2880 x 1382 (more pixels than 1080p) | the same |
| Draw calls | under 200 | 180 at most | 191 |
| Triangles | none set | 5.12 million at most | 1.34 million |
| Download | none set | 449 kB of code and 50 kB of map data, both gzipped, 2 MB of surfaces, and the fonts | 416 kB and 25 kB |

**How:** 104 places along the streets all over the map, 3 directions each, at 10:00. After each jump the script waits until the nearby details are swapped in, and only then counts draw calls.

**Names:** every sign and street name is printed into one picture when the map loads and drawn in one call. Only the 10 nearest are live text, which stays sharp up close. Before, the 40 nearest took up to 48 calls and all others were blank.

**Detail distance:** window frames, shutters and railings are 3D up to 54 m away, and the smallest supports up to 40 m. Beyond that the same windows are painted on the wall. The plan said 120 m, but that went over 200 draw calls.

**Limits:** the browser never goes above 60 fps here, so this doesn't show how much room is left. Slower computers were not tested.

**Battery:** below 20% battery, Chrome holds every page at 30 fps, even an empty one. Measure with the charger connected.
