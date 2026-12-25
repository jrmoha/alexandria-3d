import { expect, test } from 'vitest';
import { inRing, type Pt, ringArea } from '../src/shared/geometry.ts';
import { clipLine, clipRing, closeSea } from './clip.ts';

const box = { minX: 0, maxX: 100, minZ: 0, maxZ: 100 };

test('clipLine keeps separate parts and direction', () => {
  expect(clipLine([[-10, 50], [50, 50], [50, -10], [70, -10], [70, 20]], box)).toEqual([
    [[0, 50], [50, 50], [50, 0]],
    [[70, 0], [70, 20]],
  ]);
  expect(clipLine([[-10, -10], [-10, 200]], box)).toEqual([]);
});

test('clipRing cuts at the border and drops outside shapes', () => {
  expect(ringArea(clipRing([[-10, 10], [10, 10], [10, 30], [-10, 30]], box))).toBe(200);
  expect(ringArea(clipRing([[-50, -50], [200, -50], [200, 200], [-50, 200]], box))).toBe(10_000);
  expect(clipRing([[110, 10], [120, 10], [120, 20]], box)).toEqual([]);
});

test('sea is on the right of the coastline', () => {
  const west: Pt[] = [[120, 30], [-20, 30]]; // heading west: north is on the right
  const [north] = closeSea([west], box);
  expect(ringArea(north!)).toBeCloseTo(3000);
  expect(inRing([50, 10], north!)).toBe(true);
  const [south] = closeSea([west.toReversed()], box);
  expect(ringArea(south!)).toBeCloseTo(7000);
  expect(inRing([50, 10], south!)).toBe(false);
});

test('a coastline crossing twice gives one sea with land on both sides', () => {
  const sea = closeSea([[[120, 30], [-20, 30], [-20, 10], [120, 10]]], box);
  expect(sea).toHaveLength(1);
  expect(ringArea(sea[0]!)).toBeCloseTo(2000);
  expect(inRing([50, 20], sea[0]!)).toBe(true);
});

test('a coastline that stops inside the area is an error', () => {
  expect(() => closeSea([[[120, 30], [50, 30]]], box)).toThrow(/ends inside/);
});
