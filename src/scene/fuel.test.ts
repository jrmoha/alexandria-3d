import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { FUEL, fuelFront, fuelOutlines } from './fuelPlace.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));

test('the gas station stands where OSM has it, with its pumps off the road and clear of buildings', () => {
  const { at } = area.places.find((p) => p.id === FUEL)!;
  const front = fuelFront(area)!;
  // The point in OSM is under the round roof.
  expect(distToLine(at, [front.spot(-3, 4), front.spot(3, 4)])).toBeLessThan(3.5);
  for (const corner of fuelOutlines(area).flat()) {
    expect(area.buildings.some((b) => inRing(corner, b.outer))).toBe(false);
    expect(area.streets.filter((s) => distToLine(corner, s.line) < s.width / 2).map((s) => s.id)).toEqual([]);
  }
});
