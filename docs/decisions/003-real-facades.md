# 003: Real heights, facades and surfaces

Date: 2026-12-26. Approved by Mostafa with the realism plan.

**Problem:** streets and names are real, but 220 of 236 building heights were random and every front looked the same.

**Decision**
- Heights come from Google Open Buildings 2.5D (2023, CC BY 4.0) where OSM has none. `heightSource` gains `'satellite'`.
- Fronts are described per building in `data/facades.json`, from openly licensed photos that are used **for looking only**. No photo of a real building goes into the app or this repository.
- Repeating CC0 surfaces (plaster, stone, asphalt) are allowed. `HANDOFF.md` excluded photo textures before.
- Nothing comes from Google Maps or Street View.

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
