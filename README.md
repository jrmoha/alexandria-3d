# Alexandria 3D

Walk in first person around Raml Station, Alexandria, in the browser. Stylized low-poly, built from OpenStreetMap data.

**Status:** in progress. You can walk around, with a moving tram, Arabic signs, and day and night.

![Saad Zaghloul Street at dusk](docs/screenshots/t3-dusk.jpeg)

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

The plan and architecture are in [HANDOFF.md](HANDOFF.md).

## Map data

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the [Open Database License](https://opendatacommons.org/licenses/odbl/). This covers `data/raw/`, `public/data/` and the maps in `docs/audit/`.

Some buildings, all trees and all street lamps are generated, not real. Generated buildings have ids that start with `gen/`. See [the decision](docs/decisions/001-generated-filler.md).
