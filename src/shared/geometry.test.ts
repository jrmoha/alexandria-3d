import { expect, test } from 'vitest';
import { distToLine, inRing, type Pt, ringArea, ringCentroid, ringsOverlap, ringToLine, selfIntersects } from './geometry.ts';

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

test('overlap ignores shapes that only touch', () => {
  const shift = (dx: number): Pt[] => square.map(([x, z]) => [x + dx, z]);
  expect(ringsOverlap(square, shift(5))).toBe(true);
  expect(ringsOverlap(square, square)).toBe(true);
  expect(ringsOverlap(square, shift(10))).toBe(false);
});

test('centroid and ring to line distance', () => {
  expect(ringCentroid(square)).toEqual([5, 5]);
  expect(ringToLine(square, [[-5, 13], [15, 13]])).toBe(3);
  expect(ringToLine(square, [[-5, 5], [15, 5]])).toBe(0);
});
