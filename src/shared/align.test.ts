import { expect, test } from 'vitest';
import { align, oddOneOut, type Pair, type Placement, placed, type Spot } from './align.ts';

const unit = (q: Placement['rotation']) => q.map((n) => n / Math.hypot(...q)) as Placement['rotation'];
const known: Placement = { position: [62.3, 0.4, -61.2], rotation: unit([0.9, 0.2, -0.3, 0.25]), scale: 3.7 };
/** On a wall and in front of it, in the scan's own units. */
const points: Spot[] = [[0, 0, 0], [7.5, 0.1, 0], [7.4, -4.2, 0.1], [0.2, -4.1, 0], [3.1, -1, 1.4], [5.2, 0, 1.1]];
const pairsFor = (placement: Placement, spots = points): Pair[] => spots.map((scan) => ({ scan, map: placed(placement, scan) }));

function expectSame(found: Placement, wanted: Placement) {
  expect(found.scale).toBeCloseTo(wanted.scale, 8);
  found.position.forEach((n, i) => expect(n).toBeCloseTo(wanted.position[i]!, 6));
  // A rotation and its negative are the same turn.
  expect(Math.abs(found.rotation.reduce((sum, n, i) => sum + n * wanted.rotation[i]!, 0))).toBeCloseTo(1, 10);
}

test('a known position, rotation and scale is found again', () => {
  const fit = align(pairsFor(known));
  expectSame(fit, known);
  expect(Math.max(...fit.errors)).toBeLessThan(1e-6);
  expect(fit.mirrored).toBe(false);
});

test('it also works for half turns, no turn, and points on one flat wall', () => {
  const flat: Spot[] = [[0, 0, 0], [8, 0, 0], [8, 5, 0], [0, 5, 0]];
  for (const rotation of [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1], unit([0, 1, 0, 1])] as Placement['rotation'][]) {
    for (const spots of [points, flat]) expectSame(align(pairsFor({ ...known, rotation }, spots)), { ...known, rotation });
  }
});

test('small measuring mistakes give small errors', () => {
  const off = [0.08, -0.05, 0.1, -0.09, 0.04, -0.07];
  const pairs = pairsFor(known).map(({ scan, map: [x, y, z] }, i): Pair => ({ scan, map: [x + off[i]!, y - off[5 - i]!, z + off[(i + 2) % 6]!] }));
  const fit = align(pairs);
  expect(fit.average).toBeGreaterThan(0.01);
  expect(fit.average).toBeLessThan(0.15);
  expect(Math.abs(fit.scale / known.scale - 1)).toBeLessThan(0.01);
});

test('a wrong point is named', () => {
  const pairs = pairsFor(known);
  pairs[2] = { ...pairs[2]!, map: [pairs[2]!.map[0] + 4, pairs[2]!.map[1], pairs[2]!.map[2]] };
  expect(align(pairs).average).toBeGreaterThan(0.3);
  expect(oddOneOut(pairs)).toBe(2);
  expect(oddOneOut(pairs.slice(0, 4))).toBeNull();
});

test('a mirrored scan is noticed', () => {
  const pairs = pairsFor(known).map(({ scan: [x, y, z], map }): Pair => ({ scan: [x, y, -z], map }));
  expect(align(pairs).mirrored).toBe(true);
});

test('too few points, or points on one line, are refused', () => {
  expect(() => align(pairsFor(known).slice(0, 3))).toThrow(/at least 4/);
  expect(() => align(pairsFor(known, [[0, 0, 0], [1, 0, 0], [2, 0.001, 0], [5, 0, 0]]))).toThrow(/one line/);
});
