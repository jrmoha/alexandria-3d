import { expect, test } from 'vitest';
import type { Pt } from '../../shared/geometry.ts';
import { PALM, ROUND, treeGeometry, treeKind } from './trees.ts';

test('garden trees are round, the rest are palms', () => {
  const outer: Pt[] = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const greens = [{ id: 'g', outer, holes: [] }];
  expect(treeKind([5, 5], greens)).toBe(ROUND);
  expect(treeKind([15, 5], greens)).toBe(PALM);
});

test('the shared geometry holds both kinds and stands on the ground', () => {
  const geometry = treeGeometry();
  expect(new Set(geometry.getAttribute('kind').array)).toEqual(new Set([ROUND, PALM]));
  geometry.computeBoundingBox();
  expect(geometry.boundingBox!.min.y).toBeCloseTo(0);
  expect(geometry.boundingBox!.max.y).toBeLessThan(9);
});
