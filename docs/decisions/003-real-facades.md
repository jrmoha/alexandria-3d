# 003: Real heights, facades and surfaces

Date: 2026-12-26. Approved by Mostafa with the realism plan.

**Problem:** streets and names are real, but 220 of 236 building heights were random and every front looked the same.

**Decision**
- Heights come from Google Open Buildings 2.5D (2023, CC BY 4.0) where OSM has none. `heightSource` gains `'satellite'`.
- Fronts are described per building in `data/facades.json`, from openly licensed photos that are used **for looking only**. No photo of a real building goes into the app or this repository. The one exception, since 2026-12-28, is Mostafa's own scans: see [007](007-scan-pilot.md).
- Since 2027-01-02, 17 photos without a free license may be looked at too, with their owner's permission: see [010](010-photos-with-permission.md).
- Repeating CC0 surfaces (plaster, stone, asphalt) are allowed. `HANDOFF.md` excluded photo textures before.
- Nothing comes from Google Maps or Street View.

## Surfaces in `public/textures/`

All from [Poly Haven](https://polyhaven.com), [CC0](https://creativecommons.org/publicdomain/zero/1.0/), 1K, about 2 MB in total.

| File | Source |
|---|---|
| `peeling`, `peeling-relief` | [White Rough Plaster](https://polyhaven.com/a/white_rough_plaster), Rob Tuytel |
| `plaster` | [Grey Plaster 02](https://polyhaven.com/a/grey_plaster_02), Rob Tuytel |
| `asphalt`, `asphalt-relief` | [Asphalt 02](https://polyhaven.com/a/asphalt_02), Rob Tuytel |
| `grass` | [Leafy Grass](https://polyhaven.com/a/leafy_grass), Charlotte Baglioni |

## How good are the satellite heights?

Checked against the 14 buildings that have both a floor count in OSM and enough satellite cells, predicting each one from the other 13:

| | Result |
|---|---|
| Typical (median) error | 1 floor |
| Within 1 floor | 11 of 14 |
| Average error | 1.9 floors (the random heights: 3.6) |
| Weak spot | towers: 12 and 15 floors came out as 8 and 7 |

One floor equals about 5 m on the satellite map. That is more than a real floor, because the map also reads low buildings too high. So the app uses the floor count, drawn at 4 m per floor, or 3.6 m from 8 floors up. Those two heights are estimates.

**To undo:** remove `data/raw/heights.json` and the `satellite` step in `heightOf`.
