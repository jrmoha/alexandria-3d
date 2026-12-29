import { expect, test } from 'vitest';
import { isLit } from './lit.ts';

test('only open shops at the street light the ground, and some stay dark', () => {
  const seeds = Array.from({ length: 997 }, (_, i) => i / 997);
  const share = seeds.filter((seed) => isLit({ kind: 'clothes', seed, upper: false })).length / seeds.length;
  expect(share).toBeCloseTo(0.75, 1);
  for (const kind of ['closed', 'entry', 'garage', 'barred', 'shutters'] as const) {
    expect(seeds.some((seed) => isLit({ kind, seed, upper: false }))).toBe(false);
  }
  expect(seeds.some((seed) => isLit({ kind: 'clothes', seed, upper: true }))).toBe(false);
});
