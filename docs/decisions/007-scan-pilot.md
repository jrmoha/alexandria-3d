# 007: A scan of one real front (pilot)

Date: 2026-12-28. Approved by Mostafa. The full plan is in [PILOT.md](../../PILOT.md).

**Question:** does a phone scan of a real street look good enough in the app to scan more of the city?

**Decision:** one front of Le Metropole (`way/559460421`) and its sidewalk may be shown as a Gaussian splat scan that Mostafa films. It is off unless `?scan=` is in the address.

| Decision | Chosen | Rejected |
|---|---|---|
| Renderer | Spark 2.5.0 (MIT) on the current WebGL renderer | WebGPU: the custom shaders need rewriting |
| File format | `.spz` in `public/scans/` | `.ply`: much larger |
| Scan area | One front and its sidewalk | The whole square: too much before we know it works |
| Real images | Mostafa's own scans | Keeping the "no real photos" rule of decision 003 for them too |

Other people's photos stay for looking only. The video, the frames and the `.ply` stay out of this repository.

**How**
- `data/scans.json` lists the scans. The app imports it, because it can't fetch files from `data/`.
- Spark is a separate file of about 1 MB gzipped, downloaded only when a scan is on. If it or the scan fails to load, the modeled building stays.
- Smoothed edges (antialiasing) are off while a scan is on, as Spark advises for speed.
- `?scan=test&view=photo-1` shows a made-up checkered board. `npm run test-scan` writes it.

**To keep in mind when placing the scan**
- `npm run place` finds the position, rotation and scale from the point pairs in `data/scans.json`. The average error must stay under 0.3 m.
- Give 6 points, not 4: with 4 it can't tell which one is wrong. At least one should stand away from the wall, such as the curb. When all are on the wall, a mirrored scan looks correct.
- Map corner `[73.52, -49.92]` is sharp, but the real corner is round, about 1.4 m away by the model's 3.5 m radius. Don't use it as a point. Measure along the wall from `[50.99, -72.44]` instead.
- Walls in `scans.json` are counted in `raml.json`. In the scene the ring is reversed and its corners are rounded, so the numbers differ there.
- The modeled sidewalk also has to go where the scan has its own.

**To undo:** remove `<Scan>` from `Scene.tsx`, the package, `data/scans.json` and `public/scans/`.
