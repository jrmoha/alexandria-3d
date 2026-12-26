# Alexandria 3D

Walk in first person around Raml Station, Alexandria, in the browser. Stylized low-poly, built from OpenStreetMap data.

**[Walk around now](https://jrmoha.github.io/alexandria-3d/)** (needs a keyboard and a mouse)

There is a moving tram, traffic, people, Arabic shop signs, sound, and day and night.

![The Corniche in the afternoon](docs/screenshots/v3-corniche.jpeg)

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
| `npm run audit` | Reports what the raw map data contains |
| `npm run data` | Rebuilds `public/data/raml.json` and `docs/audit/built-map.svg` |

The plan and architecture are in [HANDOFF.md](HANDOFF.md), and the speed measurements in [docs/performance.md](docs/performance.md). Every push to `main` is tested and published to GitHub Pages.

## Map data

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/). This covers `data/raw/`, `public/data/` and the maps in `docs/audit/`.

Building heights that OSM lacks are estimated from [Google Open Buildings 2.5D Temporal](https://sites.research.google/gr/open-buildings/temporal/) (2023, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), changed). See [how good they are](docs/decisions/003-real-facades.md).

Plaster, asphalt and grass surfaces are from [Poly Haven](https://polyhaven.com) (CC0).

Some buildings, all trees and all street lamps are generated, not real. Generated buildings have ids that start with `gen/`. See [the decision](docs/decisions/001-generated-filler.md). Balconies, shop windows, sidewalks, cars, people and other small details are [decoration](docs/decisions/002-decorative-detail.md) and don't show what is really there.
