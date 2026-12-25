import { expect, test } from 'vitest';
import { distToLine, inRing, project, type Pt, ringArea, selfIntersects } from './geo.ts';

const square: Pt[] = [[0, 0], [10, 0], [10, 10], [0, 10]];

test('area and self-intersection', () => {
  expect(ringArea(square)).toBe(100);
  expect(ringArea([[0, 0], [1.5, 0], [1.5, 2], [0, 2]])).toBeLessThan(4);
  expect(selfIntersects(square)).toBe(false);
  expect(selfIntersects([[0, 0], [10, 10], [10, 0], [0, 10]])).toBe(true);
});

test('point in ring and distance to a line', () => {
  expect(inRing([5, 5], square)).toBe(true);
  expect(inRing([15, 5], square)).toBe(false);
  expect(distToLine([5, 3], [[0, 0], [10, 0]])).toBe(3);
});

test('projection: east is +x, north is -z', () => {
  const [x, z] = project([29.9008, 31.2013]);
  expect(x).toBeCloseTo(95.2, 0);
  expect(z).toBeCloseTo(-111.3, 0);
});
