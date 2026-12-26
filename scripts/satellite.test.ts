import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import type { Pt } from '../src/shared/geometry.ts';
import { BOUNDS } from '../src/shared/projection.ts';
import { areaSchema } from '../src/shared/schema.ts';
import { storeys } from '../src/shared/storeys.ts';
import { heightMapSchema, satelliteFloors } from './satellite.ts';

const map = heightMapSchema.parse(JSON.parse(readFileSync('data/raw/heights.json', 'utf8')));

test('the height map covers the whole area', () => {
  expect(map.decimeters).toHaveLength(map.cols * map.rows);
  expect(map.cols * map.step).toBeGreaterThanOrEqual(BOUNDS.maxX - BOUNDS.minX);
});

test('most buildings with known floors come out within one floor', () => {
  const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
  const off = area.buildings.filter((b) => b.heightSource === 'levels').flatMap((b) => {
    const floors = satelliteFloors(map, BOUNDS, b.outer);
    return floors === null ? [] : [Math.abs(floors - storeys(b.height).floors)];
  });
  expect(off.length).toBeGreaterThan(10);
  expect(off.filter((d) => d <= 1).length / off.length).toBeGreaterThan(0.7);
});

test('open sea has no floors', () => {
  const { minX, minZ } = BOUNDS;
  const water: Pt[] = [[minX, minZ], [minX + 60, minZ], [minX + 60, minZ + 60], [minX, minZ + 60]];
  expect(satelliteFloors(map, BOUNDS, water)).toBeNull();
});
