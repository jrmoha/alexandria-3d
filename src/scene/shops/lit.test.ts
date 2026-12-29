import { expect, test } from 'vitest';
import { isLit, kioskLight, lightPools } from './lit.ts';

test('only open shops at the street light the ground, and some stay dark', () => {
  const seeds = Array.from({ length: 997 }, (_, i) => i / 997);
  const share = seeds.filter((seed) => isLit({ kind: 'clothes', seed, upper: false })).length / seeds.length;
  expect(share).toBeCloseTo(0.75, 1);
  for (const kind of ['closed', 'entry', 'garage', 'barred', 'shutters'] as const) {
    expect(seeds.some((seed) => isLit({ kind, seed, upper: false }))).toBe(false);
  }
  expect(seeds.some((seed) => isLit({ kind: 'clothes', seed, upper: true }))).toBe(false);
});

test('a kiosk is lit inside only, and lights the ground in front of its counter', () => {
  expect(kioskLight(0, 1.9, -0.8)).toBeGreaterThan(0.5);
  for (const [x, y, z] of [[1, 1.9, 0], [0, 1.9, -1], [0, 0.5, 0.9], [0, 2.52, 0]] as const) expect(kioskLight(x, y, z)).toBe(0);
  const [pool] = lightPools([], [{ at: [10, 20], turn: Math.PI / 2, key: 'k' }]);
  expect(pool?.at[0]).toBeCloseTo(11);
  expect(pool?.at[1]).toBeCloseTo(20);
});
