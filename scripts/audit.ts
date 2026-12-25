import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import type { Feature, FeatureCollection } from 'geojson';
import { distToLine, inRing, type Pt, ringArea, selfIntersects } from '../src/shared/geometry.ts';
import { BOUNDS, project } from '../src/shared/projection.ts';

const TILE = 125;
const GRID = 4;
const SIGN_REACH = 15;

const raw = JSON.parse(readFileSync('data/raw/raml.geojson', 'utf8')) as FeatureCollection;
const tag = (f: Feature, key: string): string | undefined => f.properties?.[key];
const id = (f: Feature) => String(f.id);
const label = (f: Feature) => `${id(f)} ${tag(f, 'name') ?? ''}`.trim();
const pct = (n: number, total: number) => `${n} (${total ? Math.round((100 * n) / total) : 0}%)`;

const { minX, maxX, minZ, maxZ } = BOUNDS;
const inBox = ([x, z]: Pt) => x >= minX && x <= maxX && z >= minZ && z <= maxZ;

/** Outer rings, without the repeated closing point. */
function outers(f: Feature): Pt[][] {
  const g = f.geometry;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  return polys.map((p) => p[0]!.slice(0, -1).map(project));
}
const line = (f: Feature): Pt[] => (f.geometry.type === 'LineString' ? f.geometry.coordinates.map(project) : []);

const buildings = raw.features.filter((f) => tag(f, 'building') && outers(f).length);
const unclosed = raw.features.filter((f) => tag(f, 'building') && !outers(f).length);
const rings = buildings.flatMap(outers);
const broken = buildings.flatMap((f) =>
  outers(f).flatMap((r) => [
    ...(ringArea(r) < 4 ? [`under 4 m²: ${label(f)}`] : []),
    ...(selfIntersects(r) ? [`self-intersects: ${label(f)}`] : []),
  ]),
);
const height = buildings.filter((f) => tag(f, 'height'));
const levels = buildings.filter((f) => tag(f, 'building:levels'));
const streets = raw.features.filter((f) => tag(f, 'highway') && f.geometry.type !== 'Point');
const named = streets.filter((f) => tag(f, 'name:ar') ?? tag(f, 'name'));
const shops = raw.features.filter((f) => tag(f, 'shop'));
const namedShops = shops.filter((f) => tag(f, 'name:ar') ?? tag(f, 'name'));
const signPoints = namedShops.flatMap((f) => (f.geometry.type === 'Point' ? [project(f.geometry.coordinates)] : []));
const closed = rings.map((r) => [...r, r[0]!]);
const reachable = signPoints.filter((p) => closed.some((r) => inRing(p, r) || distToLine(p, r) <= SIGN_REACH));

console.log(`Features: ${raw.features.length}, exported ${(raw as { timestamp?: string }).timestamp ?? '?'}`);
console.log(`\nBUILDINGS: ${buildings.length}, building parts: ${raw.features.filter((f) => tag(f, 'building:part')).length}`);
console.log(`  height tag: ${pct(height.length, buildings.length)}, levels tag: ${pct(levels.length, buildings.length)}`);
console.log(`  broken shapes: ${broken.length}, not a polygon: ${unclosed.length}`);
for (const b of [...broken, ...unclosed.map(label)]) console.log(`    ${b}`);

console.log(`\nSTREETS: ${streets.length} ways, named ${pct(named.length, streets.length)}, unique names ${new Set(named.map((f) => tag(f, 'name:ar') ?? tag(f, 'name'))).size}`);
const cars = streets.filter((f) => !/footway|steps|pedestrian|path/.test(tag(f, 'highway')!));
console.log(`  car streets: ${cars.length}, named ${pct(cars.filter((f) => named.includes(f)).length, cars.length)}`);

console.log(`\nSHOPS: ${shops.length}, named ${pct(namedShops.length, shops.length)}`);
console.log(`  named shop points within ${SIGN_REACH} m of a building: ${pct(reachable.length, signPoints.length)}`);
console.log(`TREES: ${raw.features.filter((f) => tag(f, 'natural') === 'tree').length}`);

console.log('\nRAILWAY');
for (const f of raw.features.filter((x) => tag(x, 'railway'))) {
  console.log(`  ${tag(f, 'railway')} ${f.geometry.type} ${label(f)}`);
}
console.log('\nSQUARES AND PARKS');
for (const f of raw.features) {
  const kind = tag(f, 'place') ?? tag(f, 'leisure') ?? (tag(f, 'highway') === 'pedestrian' ? 'pedestrian' : undefined);
  if (kind) console.log(`  ${kind} ${f.geometry.type} ${label(f)}`);
}

const coast = raw.features.filter((f) => tag(f, 'natural') === 'coastline').map(line);
const coastInBox = coast.flat().filter(inBox);
console.log(`\nCOASTLINE: ${coast.length} way(s), ${coastInBox.length} points inside the box`);

/** Coastlines have water on the right. z points south, so a positive cross product is right. */
function isSea(p: Pt): boolean {
  let best = Infinity;
  let sea = false;
  for (const c of coast) {
    for (let i = 1; i < c.length; i++) {
      const [a, b] = [c[i - 1]!, c[i]!];
      const d = distToLine(p, [a, b]);
      if (d < best) {
        best = d;
        sea = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0;
      }
    }
  }
  return sea;
}

const streetLines = streets.map(line).filter((l) => l.length > 1);
const parks = raw.features.filter((f) => tag(f, 'leisure') ?? tag(f, 'landuse')).flatMap(outers);
const tiles = new Map<string, { land: number; built: number }>();
const total = { sea: 0, built: 0, park: 0, street: 0, empty: 0 };
for (let z = minZ + GRID / 2; z < maxZ; z += GRID) {
  for (let x = minX + GRID / 2; x < maxX; x += GRID) {
    const p: Pt = [x, z];
    const kind = isSea(p) ? 'sea'
      : rings.some((r) => inRing(p, r)) ? 'built'
      : parks.some((r) => inRing(p, r)) ? 'park'
      : streetLines.some((l) => distToLine(p, l) < 6) ? 'street' : 'empty';
    total[kind]++;
    if (kind === 'sea') continue;
    const key = `${Math.floor((z - minZ) / TILE)},${Math.floor((x - minX) / TILE)}`;
    const t = tiles.get(key) ?? { land: 0, built: 0 };
    t.land++;
    if (kind === 'built') t.built++;
    tiles.set(key, t);
  }
}
const all = Object.values(total).reduce((a, b) => a + b);
console.log('\nGROUND COVER OF THE BOX (street = within 6 m of a street line)');
for (const [k, n] of Object.entries(total)) console.log(`  ${k}: ${Math.round((100 * n) / all)}%`);
console.log(`\nLAND COVERED BY BUILDINGS, per ${TILE} m tile (north at top, west at left, "sea" = no land)`);
for (let r = 0; r * TILE < maxZ - minZ - 1; r++) {
  const row = [];
  for (let c = 0; c * TILE < maxX - minX - GRID; c++) {
    const t = tiles.get(`${r},${c}`);
    row.push((t ? `${Math.round((100 * t.built) / t.land)}%` : 'sea').padStart(5));
  }
  console.log(row.join(''));
}

const d = (ps: Pt[], close = false) => `M${ps.map(([x, z]) => `${x.toFixed(1)} ${z.toFixed(1)}`).join('L')}${close ? 'Z' : ''}`;
const path = (ds: string[], attrs: string) => `<path d="${ds.join('')}" ${attrs}/>`;
mkdirSync('docs/audit', { recursive: true });
writeFileSync(
  'docs/audit/map.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" width="1040" height="1000" viewBox="${minX} ${minZ} ${maxX - minX} ${maxZ - minZ}" style="background:#f4ead5">
${path(parks.map((r) => d(r, true)), 'fill="#a9c98b"')}
${path(streetLines.map((l) => d(l)), 'fill="none" stroke="#fff" stroke-width="6"')}
${path(rings.map((r) => d(r, true)), 'fill="#b5654a"')}
${path(raw.features.filter((f) => tag(f, 'railway') === 'tram').map((f) => d(line(f))), 'fill="none" stroke="#222" stroke-width="1.5"')}
${path(coast.map((l) => d(l)), 'fill="none" stroke="#1f78b4" stroke-width="3"')}
${signPoints.map(([x, z]) => `<circle cx="${x.toFixed(1)}" cy="${z.toFixed(1)}" r="1.5" fill="#6a3d9a"/>`).join('')}
</svg>
`,
);
console.log('\nMap: docs/audit/map.svg');
