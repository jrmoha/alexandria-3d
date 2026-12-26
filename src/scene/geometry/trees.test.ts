import { expect, test } from 'vitest';
import type { Pt } from '../../shared/geometry.ts';
import { PALM, ROUND, treeGeometry, treeKind } from './trees.ts';

test('most garden trees are palms and some are round, the rest are all palms', () => {
  const outer: Pt[] = [[0, 0], [10, 0], [10, 10], [0, 10]];
  const greens = [{ id: 'g', outer, holes: [] }];
  const kinds = Array.from({ length: 81 }, (_, i) => treeKind([1 + (i % 9), 1 + Math.floor(i / 9)], greens));
  const round = kinds.filter((k) => k === ROUND).length;
  expect(round).toBeGreaterThan(4);
  expect(round).toBeLessThan(40);
  expect(treeKind([15, 5], greens)).toBe(PALM);
});

test('the shared geometry holds both kinds and stands on the ground', () => {
  const geometry = treeGeometry();
  expect(new Set(geometry.getAttribute('kind').array)).toEqual(new Set([ROUND, PALM]));
  geometry.computeBoundingBox();
  expect(geometry.boundingBox!.min.y).toBeCloseTo(0);
  expect(geometry.boundingBox!.max.y).toBeLessThan(9);
});
