import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing } from '../shared/geometry.ts';
import { project } from '../shared/projection.ts';
import { areaSchema } from '../shared/schema.ts';
import { curved, distToTram, tramTracks } from '../shared/tram.ts';
import { PLATFORM_TOP, platformBenches, PLATFORMS, SHELTERS, station, stationOutlines, WIRE, wirePoles } from './station.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
type Feature = { id?: string; properties: Record<string, unknown>; geometry: { type: string; coordinates: unknown } };
const osm = (JSON.parse(readFileSync('data/raw/raml.geojson', 'utf8')) as { features: Feature[] }).features;
const find = (id: string) => osm.find((f) => (f.id ?? f.properties['@id']) === id)!;

test('platforms and shelters are where OSM has them', () => {
  for (const [id, corners] of PLATFORMS) {
    const ring = (find(id).geometry.coordinates as [number, number][][])[0]!.map((c) => project(c));
    corners.forEach((p, i) => expect(Math.hypot(p[0] - ring[i]![0], p[1] - ring[i]![1])).toBeLessThan(0.02));
  }
  for (const [id, at] of SHELTERS) {
    const p = project(find(id).geometry.coordinates as [number, number]);
    expect(Math.hypot(p[0] - at[0], p[1] - at[1])).toBeLessThan(0.02);
  }
});

test('the shade under platform benches lies under the seats, on a platform', () => {
  const benches = platformBenches();
  const seats = station(area).boxes.filter(({ size }) => size[0] === 2.2 && size[2] === 0.46);
  expect(benches.length).toBeGreaterThan(3);
  expect(benches.map((b) => b.at)).toEqual(seats.map(({ at }) => [at[0], at[2]]));
  for (const { at } of benches) expect([...PLATFORMS.values()].some((ring) => inRing(at, ring))).toBe(true);
  for (const { at } of seats) expect(at[1]).toBeGreaterThan(PLATFORM_TOP + 0.3);
});

test('nothing at the station stands in the way of the tram', () => {
  for (const ring of [...PLATFORMS.values(), ...stationOutlines(area)]) {
    for (const p of ring) expect(distToTram(p, area)).toBeGreaterThan(1.45);
  }
});

test('poles stay out of roads and buildings and carry the wire', () => {
  const poles = wirePoles(area);
  expect(poles.length).toBeGreaterThan(12);
  for (const { at, over } of poles) {
    expect(area.buildings.some((b) => inRing(at, b.outer))).toBe(false);
    expect(area.streets.some((s) => s.kind !== 'foot' && distToLine(at, s.line) < s.width / 2)).toBe(false);
    expect(distToLine(over, curved(area.tram!.line))).toBeLessThan(0.01);
  }
  const { wires } = station(area);
  expect(wires.length % 2).toBe(0);
  expect(Math.min(...wires.map((w) => w[1]))).toBe(WIRE);
});

test('there are two tracks side by side, both under a wire', () => {
  const [first, second] = tramTracks(area);
  for (const p of second!) expect(distToLine(p, first!)).toBeLessThan(5);
  const low = station(area).wires.filter((w) => w[1] === WIRE);
  for (const p of curved(second!)) expect(low.some((w) => Math.hypot(w[0] - p[0], w[2] - p[1]) < 0.01)).toBe(true);
});
