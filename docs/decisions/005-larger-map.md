# 005: A larger map

Date: 2026-12-26. Approved by Mostafa.

**Problem:** the free photos of the first area were nearly used up, and known places such as فيروز and Safeya Zaghloul Street ended at the edge of the map.

**Decision:** the map grows to the south and east, from 520 x 500 m to 730 x 720 m, about twice the area. The west and north edges stay, so everything already built keeps its place.

| | Before | After |
|---|---|---|
| Real buildings from OSM | 68 | 157 |
| Generated buildings | 168 | 482 |
| Streets | 129 | 228 |
| Shops and places | 279 | 418 |

**How:** `npm run osm` downloads the area with the query from `HANDOFF.md`. With the old edges it gives exactly the same map as the first export from the website.

**Things in OSM that needed a rule**
- Four outlines reach across the middle of a street: `way/1175647435`, `way/1177179112`, `way/1177179115` and `way/1177179124`. `offRoads` in `scripts/area.ts` cuts them back to the edge of the road, so the streets can be walked. The real buildings are probably drawn a little off in OSM.
- Kom el-Dikka is tagged as a dig site and as a park. It counts as a park, so no buildings are generated on it.
- A courtyard cut by the edge of the map is left out.

**Limits:** most new buildings have typical fronts, not real ones. Safeya Zaghloul Street, the cinemas and the opera house still need photos.
