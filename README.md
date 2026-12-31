# Alexandria 3D

Walk in first person around Raml Station, Alexandria, in the browser. Stylized low-poly, built from OpenStreetMap data.

**[Walk around now](https://jrmoha.github.io/alexandria-3d/)** (needs a keyboard and a mouse)

There is a moving tram with its station, the cathedral and the synagogue, real shop names, kiosks and cafés, and day and night. People, cars and sound are switched off for now in `src/shared/features.ts`.

![Shops on Saad Zaghloul Street by day and at night](docs/screenshots/s3-shops.jpg)

![The Moassat Building, the Corniche and Safiya Zaghloul Street](docs/screenshots/m5-streets.jpg)

## Run it

Needs Node 22.12 or newer.

```sh
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | Runs the tests |
| `npm run typecheck` / `npm run lint` | Checks the code |
| `npm run shots -- <name>` | Builds the app and saves 29 pictures of it to `shots/<name>/`, always from the same places. Needs `npx playwright install chromium` once |
| `npm run perf` | Counts draw calls and triangles all over the map, and fails over the limits. Takes about 2 to 3 minutes and the same browser |
| `npm run audit` | Reports what the raw map data contains |
| `npm run osm` | Downloads the area from OpenStreetMap again |
| `npm run heights` | Downloads the satellite building heights again |
| `npm run outlines` | Downloads Google's building outlines again (950 MB, several minutes) |
| `npm run data` | Rebuilds `public/data/` and `docs/audit/built-map.svg` |
| `npm run place` | Works out where a scan goes, and how far off each point is |
| `npm run test-scan` | Writes the made-up board shown by `?scan=test` |

Add `?view=photo-1` to `photo-6` to the address to stand where real photos were taken. [What those photos show](docs/reference/buildings.md) is how the fronts were described.

The other fixed places are `corniche`, `station`, `shopping`, `side-street`, `east` and `above`. Add `&hour=22` for another time of day, and `&still` to stop everything that moves.

The plan and architecture are in [HANDOFF.md](HANDOFF.md), and the speed measurements in [docs/performance.md](docs/performance.md). Every push to `main` is tested. Publishing to GitHub Pages is manual for now: run the "Test and publish" workflow by hand.

## Map data

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/). This covers `data/raw/`, `public/data/` and the maps in `docs/audit/`.

Building heights that OSM lacks are estimated from [Google Open Buildings 2.5D Temporal](https://sites.research.google/gr/open-buildings/temporal/) (2023, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), changed). See [how good they are](docs/decisions/003-real-facades.md).

Some building outlines that OSM lacks are from [Google Open Buildings V3](https://sites.research.google/gr/open-buildings/) (2023, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), changed). Their ids start with `gob/`. See [the decision](docs/decisions/008-open-buildings.md).

Some shops that OSM lacks are from [Overture Maps](https://docs.overturemaps.org/attribution) (December 2026, changed, [licenses](public/licenses/overture.txt)). Their ids start with `ovt/`, and their spots are approximate. See [the decision](docs/decisions/009-overture-shops.md).

Plaster, asphalt and grass surfaces are from [Poly Haven](https://polyhaven.com) (CC0).

Some buildings, all trees and all street lamps are generated, not real. Generated buildings have ids that start with `gen/`. See [the decision](docs/decisions/001-generated-filler.md). Balconies, shop windows, sidewalks, cars, people and other small details are [decoration](docs/decisions/002-decorative-detail.md) and don't show what is really there.
