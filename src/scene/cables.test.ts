import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { insideAny } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { cables } from './cables.ts';

test('cables hang above traffic and between buildings, not through them', () => {
  const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
  const points = cables(area);
  expect(points.length).toBeGreaterThan(500);
  expect(Math.min(...points.map((p) => p[1]))).toBeGreaterThan(4.5);
  // The two ends touch their walls, so only the points between them are checked.
  const between = points.filter((_, i) => i % 16 > 2 && i % 16 < 13);
  const inBuilding = insideAny(area.buildings.map((b) => b.outer));
  expect(between.filter(([x, , z]) => inBuilding([x, z]))).toEqual([]);
});
