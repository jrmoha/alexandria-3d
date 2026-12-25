import { expect, test } from 'vitest';
import { type Area, areaSchema } from './schema.ts';

const area: Area = {
  version: 1,
  bounds: { minX: 0, maxX: 10, minZ: 0, maxZ: 10 },
  spawn: { at: [5, 5], headingDeg: 0 },
  buildings: [
    { id: 'way/1', outer: [[0, 0], [1, 0], [1, 1]], holes: [], height: 16, heightSource: 'levels', color: 0xe0c79a },
  ],
  streets: [],
  greens: [],
  squares: [],
  sea: [],
  tram: null,
  trees: [],
  places: [],
};

test('accepts valid data', () => {
  expect(areaSchema.parse(area)).toEqual(area);
});

test.each([
  ['wrong version', { ...area, version: 2 }],
  ['unknown field', { ...area, extra: 1 }],
  ['ring with 2 points', { ...area, sea: [[[0, 0], [1, 1]]] }],
  ['zero height', { ...area, buildings: [{ ...area.buildings[0], height: 0 }] }],
  ['NaN coordinate', { ...area, trees: [[Number.NaN, 0]] }],
])('rejects %s', (_, bad) => {
  expect(areaSchema.safeParse(bad).success).toBe(false);
});
