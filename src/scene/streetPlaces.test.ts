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
