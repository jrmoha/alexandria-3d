# 001: Generated filler buildings, trees and street lamps

Date: 2026-12-25. Approved by Mostafa at Gate A.

**Problem:** OSM has 68 buildings and 0 trees in the area. The east and southeast blocks are mostly empty (see `npm run audit`).

**Decision:** the build script may generate two things:
- Plain, unnamed filler buildings in empty blocks
- Trees, placed by rule in the parks and along the Corniche (since 2026-12-29 also in yards, see below)

**Limits:** ids start with `gen/`, results are the same on every build, and real OSM shapes always win. Names, streets, shops and landmarks are never generated.

**Rejected:** a smaller area (shorter walk), and mapping the buildings in OSM first (most manual work).

**To undo:** turn off the generator in the build script.

## Update, 2026-12-25: street lamps

Approved by Mostafa with the T3 plan. OSM has no street lamps in this export, so the app places them by rule along the main streets, about every 25 m. They are made when the app loads and are not in `raml.json`.

## Update, 2026-12-29: fewer generated buildings

Real outlines from Google now come before generated ones, see [008](008-open-buildings.md).

## Update, 2026-12-29: trees in yards

Approved by Mostafa. The open ground of the medical campus and of one school was empty, so the build script also places trees there: along the roads and a few in the open. OSM has no trees there, so these don't show where real ones stand. They keep 3 m from walls, and the Faculty of Medicine's gate and round tower stay in view. Benches there are decoration, see [002](002-decorative-detail.md).
