# 008: Real outlines from Google Open Buildings

Date: 2026-12-29. Approved by Mostafa.

**Problem:** OSM has 224 buildings here, and the other 649 were invented (decision 001).

**Decision:** where OSM has nothing, the map uses outlines from [Google Open Buildings V3](https://sites.research.google/gr/open-buildings/) (2023, CC BY 4.0). In this order:
1. OSM buildings, unchanged.
2. The 36 generated buildings whose fronts were made by hand (`data/facades.json`). They keep their ids, shapes and places.
3. Google outlines. Their ids start with `gob/`.
4. Generated buildings, only in the gaps that are left.

| | Before | After |
|---|---|---|
| From OSM | 224 | 224 |
| From Google | 0 | 476 |
| Generated | 649 | 284 |

**Rules for a Google outline** (`scripts/open-buildings.ts`)
- It moves 6 m west and 2 m north. That makes it overlap OSM the most, and Google's own height map also fits best at the same move.
- It is cut back at streets, rails and other buildings. If less than 60% is left, or it still touches something, it is left out.
- Left out too: under 30 m², over 1,000 m² (often several buildings drawn as one), long thin strips, and places where the satellite heights show no building.
- University, school, hospital and arts centre grounds may hold Google outlines, but no generated buildings. Parks, squares and the opera house grounds hold neither.
- When two overlap, the one Google is surer about goes first.

**What to know**
- The outlines are guesses by a computer from satellite pictures, so some are wrong. Names, shops and fronts still come only from OSM and photos.
- `npm run outlines` downloads them again. It reads about 950 MB and takes several minutes. `data/raw/outlines.json` keeps only our area.
- [This picture](../audit/open-buildings.jpg) shows OSM, the old generated buildings and all 1,255 Google outlines before the rules.

**To undo:** in `scripts/build-area.ts`, leave out the last argument of `buildArea`, then run `npm run data`.
