import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { facadesSchema } from '../shared/facades.ts';
import { distToLine, inRing, ringCentroid, type Pt } from '../shared/geometry.ts';
import { project } from '../shared/projection.ts';
import { areaSchema } from '../shared/schema.ts';
import { distToTram } from '../shared/tram.ts';
import { arrange } from './arrange.ts';
import { BINS, FOUNTAINS, TAPS } from './osmObjects.ts';
import { streetOutlines } from './streetPlaces.ts';

const read = (name: string) => JSON.parse(readFileSync(name, 'utf8')) as unknown;
const area = areaSchema.parse(read('public/data/raml.json'));
const { objects } = arrange(area, facadesSchema.parse(read('public/data/facades.json')).facades);
const placed = [...objects.kiosks, ...objects.ads, ...objects.tables, ...objects.pots];

test('fountains, bins and taps are where OSM has them', () => {
  type Feature = { id?: string; properties: Record<string, unknown>; geometry: { type: string; coordinates: unknown } };
  const { features } = read('data/raw/raml.geojson') as { features: Feature[] };
  for (const [id, at] of [...FOUNTAINS, ...BINS, ...TAPS]) {
    const { type, coordinates } = features.find((f) => (f.id ?? f.properties['@id']) === id)!.geometry;
    const p = type === 'Point' ? project(coordinates as Pt) : ringCentroid((coordinates as Pt[][])[0]!.slice(1).map((c) => project(c)));
    expect(Math.hypot(p[0] - at[0], p[1] - at[1]), id).toBeLessThan(0.15);
  }
});

test('the map has every bin of OSM', () => {
  const { features } = read('data/raw/raml.geojson') as { features: { id?: string; properties: Record<string, unknown> }[] };
  const ids = features.filter((f) => f.properties.amenity === 'waste_basket').map((f) => String(f.id ?? f.properties['@id']));
  expect(ids).toEqual(expect.arrayContaining(['node/9407937908', 'node/11645472081', 'node/9641958550']));
  expect(objects.bins.map((b) => b.key).toSorted()).toEqual(ids.toSorted());
});

test('bins stay where OSM has them, except those in a roadway or a wall, which stand beside it', () => {
  const inRoad = (at: Pt) => area.streets.some((s) => s.kind !== 'foot' && distToLine(at, s.line) < s.width / 2);
  const inWall = (at: Pt) => area.buildings.some(({ outer }) => inRing(at, outer) || distToLine(at, [...outer, outer[0]!]) < 0.35);
  expect(objects.bins.map((b) => b.key).toSorted()).toEqual([...BINS.keys()].toSorted());
  const moved = objects.bins.filter(({ key, at }) => Math.hypot(at[0] - BINS.get(key)![0], at[1] - BINS.get(key)![1]) > 0);
  expect(moved.map((b) => b.key).toSorted()).toEqual(['node/11645472081', 'node/9641958550', 'node/9641958553', 'node/9641958559', 'node/9641958561']);
  for (const { key, at } of objects.bins) expect(inRoad(at) || inWall(at), key).toBe(false);
  for (const { key, at } of moved) {
    expect(inRoad(BINS.get(key)!) || inWall(BINS.get(key)!), key).toBe(true);
    expect(Math.hypot(at[0] - BINS.get(key)![0], at[1] - BINS.get(key)![1]), key).toBeLessThan(4);
    expect(area.buildings.some((b) => inRing(at, b.outer)), key).toBe(false);
  }
});

test('nothing stands on a road, in a building or on the tram line', () => {
  for (const { at } of placed) {
    expect(area.buildings.some((b) => inRing(at, b.outer))).toBe(false);
    expect(area.streets.some((s) => distToLine(at, s.line) < s.width / 2)).toBe(false);
    expect(distToTram(at, area)).toBeGreaterThan(2);
  }
});

test('there is some of everything, but not too much', () => {
  expect(objects.kiosks.length).toBeGreaterThan(2);
  expect(objects.kiosks.length).toBeLessThan(45);
  expect(objects.ads.length).toBeGreaterThan(8);
  expect(objects.ads.length).toBeLessThan(130);
  expect(objects.tables.length).toBeGreaterThan(5);
  expect(objects.stops.map((s) => s.name)).toContain('محطة الرمل');
});

test('the start is not blocked', () => {
  expect(streetOutlines(objects).some((ring) => distToLine(area.spawn.at, [...ring, ring[0]!]) < 1)).toBe(false);
});
