/**
 * Downloads our area from OpenStreetMap and saves it like an Overpass Turbo export.
 * Run with `npm run osm`, then `npm run heights` and `npm run data`. A file name as argument reads a saved answer instead.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import type { Feature, Geometry, Position } from 'geojson';

import { inRing, type Pt, ringArea } from '../src/shared/geometry.ts';
import { BOX } from '../src/shared/projection.ts';

type Tags = Record<string, string>;
type Spot = { lat: number; lon: number };
type Element =
  | { type: 'node'; id: number; tags?: Tags } & Spot
  | { type: 'way'; id: number; tags?: Tags; geometry: Spot[] }
  | { type: 'relation'; id: number; tags?: Tags; members: { type: string; role: string; geometry?: Spot[] }[] };

const SERVER = 'https://overpass-api.de/api/interpreter';
const WANTED = [
  'nwr["building"]', 'nwr["building:part"]', 'way["highway"]', 'nwr["railway"]', 'nwr["leisure"]', 'nwr["place"="square"]',
  'nwr["natural"]', 'nwr["landuse"="grass"]', 'nwr["historic"]', 'nwr["tourism"]', 'nwr["amenity"]', 'nwr["shop"]',
];

async function download(): Promise<string> {
  const query = `[out:json][timeout:90][bbox:${BOX.south},${BOX.west},${BOX.north},${BOX.east}];(${WANTED.map((w) => `${w};`).join('')});out geom;`;
  const answer = await fetch(SERVER, {
    method: 'POST', headers: { 'User-Agent': 'map-export/1.0' }, body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(90_000),
  });
  if (!answer.ok) throw new Error(`The map server answered ${answer.status}`);
  return answer.text();
}

const position = ({ lon, lat }: Spot): Position => [lon, lat];
const same = (a: Position, b: Position) => a[0] === b[0] && a[1] === b[1];
const AREAS = ['building', 'building:part', 'leisure', 'landuse', 'amenity', 'shop', 'tourism', 'historic', 'place', 'public_transport'];
/** Outer rings run counterclockwise and holes clockwise, as in the GeoJSON standard. */
const wound = (ring: Position[], outer: boolean) => {
  const twice = ring.reduce((sum, p, i) => (i ? sum + ring[i - 1]![0]! * p[1]! - p[0]! * ring[i - 1]![1]! : 0), 0);
  return twice > 0 === outer ? ring : ring.toReversed();
};

function wayShape(line: Position[], tags: Tags): Geometry {
  const closed = line.length > 3 && same(line[0]!, line.at(-1)!);
  const area = tags.area !== 'no' && (tags.area === 'yes' || AREAS.some((k) => tags[k] && tags[k] !== 'no') || (tags.natural && tags.natural !== 'coastline'));
  return closed && area ? { type: 'Polygon', coordinates: [wound(line, true)] } : { type: 'LineString', coordinates: line };
}

/** Joins the ways of a relation into closed rings. */
function rings(lines: Position[][]): Position[][] {
  const left = lines.map((l) => [...l]);
  const done: Position[][] = [];
  while (left.length) {
    const ring = left.pop()!;
    while (!same(ring[0]!, ring.at(-1)!)) {
      const i = left.findIndex((l) => same(l[0]!, ring.at(-1)!) || same(l.at(-1)!, ring.at(-1)!));
      if (i < 0) break;
      const [next] = left.splice(i, 1);
      ring.push(...(same(next![0]!, ring.at(-1)!) ? next! : next!.toReversed()).slice(1));
    }
    if (ring.length > 3 && same(ring[0]!, ring.at(-1)!)) done.push(ring);
  }
  return done;
}

function feature(e: Element): Feature | null {
  const tags = e.tags ?? {};
  const id = `${e.type}/${e.id}`;
  const make = (geometry: Geometry): Feature => ({ type: 'Feature', id, properties: { '@id': id, ...tags }, geometry });
  if (e.type === 'node') return make({ type: 'Point', coordinates: position(e) });
  if (e.type === 'way') return make(wayShape(e.geometry.map(position), tags));
  if (tags.type !== 'multipolygon') return null;
  const of = (role: string) => rings(e.members.filter((m) => m.type === 'way' && m.role === role && m.geometry).map((m) => m.geometry!.map(position)));
  const [outers, inners] = [of('outer'), of('inner')];
  const polygons = outers.map((outer) => [wound(outer, true), ...inners.filter((r) => inRing(r[0] as Pt, outer as Pt[])).map((r) => wound(r, false))]);
  if (!polygons.length || polygons.every(([outer]) => ringArea(outer as Pt[]) === 0)) return null;
  return make(polygons.length === 1 ? { type: 'Polygon', coordinates: polygons[0]! } : { type: 'MultiPolygon', coordinates: polygons });
}

const saved = process.argv[2];
const answer = JSON.parse(saved ? readFileSync(saved, 'utf8') : await download()) as { osm3s: { timestamp_osm_base: string }; elements: Element[] };
const features = answer.elements.map(feature).filter((f) => f !== null);
if (features.length < 500) throw new Error(`Only ${features.length} things came back, so nothing was saved`);
writeFileSync('data/raw/raml.geojson', `${JSON.stringify({
  type: 'FeatureCollection',
  generator: 'overpass-api.de, scripts/osm.ts',
  copyright: 'The data included in this document is from www.openstreetmap.org. The data is made available under ODbL.',
  timestamp: answer.osm3s.timestamp_osm_base,
  features,
}, null, 1)}\n`);
console.log(`saved ${features.length} things from OpenStreetMap, ${answer.osm3s.timestamp_osm_base}`);
