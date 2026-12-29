import { readFileSync } from 'node:fs';
import type { FeatureCollection, Polygon } from 'geojson';
import { expect, test } from 'vitest';
import { distToLine, inRing } from '../shared/geometry.ts';
import { project } from '../shared/projection.ts';
import { areaSchema } from '../shared/schema.ts';
import { bayLines, groundsGeometry } from './grounds.ts';
import { GROUNDS } from './groundsPlace.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));

test('every car park and yard has its outline from OSM', () => {
  const raw = JSON.parse(readFileSync('data/raw/raml.geojson', 'utf8')) as FeatureCollection;
  for (const [id, { kind, outer }] of GROUNDS) {
    const feature = raw.features.find((f) => f.id === id)!;
    expect(kind === 'parking').toBe(feature.properties?.amenity === 'parking');
    const ring = (feature.geometry as Polygon).coordinates[0]!.slice(0, -1).map((c) => project(c));
    expect(outer).toHaveLength(ring.length);
    for (const [i, p] of outer.entries()) expect(Math.hypot(p[0] - ring[i]![0], p[1] - ring[i]![1])).toBeLessThan(0.02);
  }
});

test('parking lines stay in the car parks and off the roads', () => {
  const lines = bayLines(area);
  expect(lines.length).toBeGreaterThan(15);
  const parks = [...GROUNDS.values()].filter((g) => g.kind === 'parking');
  for (const p of lines.flatMap((l) => [l.from, l.to])) {
    expect(parks.some((g) => inRing(p, g.outer))).toBe(true);
    expect(area.streets.every((s) => distToLine(p, s.line) > s.width / 2)).toBe(true);
  }
});

test('grounds end at the edge of the map and face up', () => {
  const { position, normal } = groundsGeometry(area).attributes;
  const { minX, maxX, minZ, maxZ } = area.bounds;
  for (let i = 0; i < position!.count; i++) {
    const [x, z] = [position!.getX(i), position!.getZ(i)];
    if (x < minX - 0.01 || x > maxX + 0.01 || z < minZ - 0.01 || z > maxZ + 0.01) throw new Error(`Outside the map: ${x}, ${z}`);
    expect(normal!.getY(i)).toBe(1);
  }
});
