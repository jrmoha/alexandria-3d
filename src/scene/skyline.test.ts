import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { inRing } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { extendSea } from './geometry/horizon.ts';
import { roadsOnward, skyline } from './skyline.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));

test('the made-up skyline stays outside the map and out of the sea', () => {
  const blocks = skyline(area).map((d) => d.building);
  expect(blocks.length).toBeGreaterThan(300);
  const { minX, maxX, minZ, maxZ } = area.bounds;
  const corners = blocks.flatMap((b) => b.outer);
  expect(blocks.filter((b) => b.outer.some(([x, z]) => x > minX && x < maxX && z > minZ && z < maxZ))).toEqual([]);
  const sea = extendSea(area.sea[0]!, area.bounds, 2000);
  expect(corners.filter((p) => inRing(p, sea))).toEqual([]);
});

test('roads go on past the edge, away from the map', () => {
  const roads = roadsOnward(area);
  expect(roads.length).toBeGreaterThan(5);
  const { minX, maxX, minZ, maxZ } = area.bounds;
  for (const { line: [, [x, z]] } of roads) expect(x < minX || x > maxX || z < minZ || z > maxZ).toBe(true);
});
