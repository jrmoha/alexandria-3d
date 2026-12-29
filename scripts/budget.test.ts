import { expect, test } from 'vitest';
import { LIMITS, limitsFrom, overLimits } from './budget.ts';

test('the limits are 200 draw calls and 8 million triangles', () => {
  expect(limitsFrom([])).toEqual({ drawCalls: 200, triangles: 8_000_000 });
  expect(overLimits({ drawCalls: 200, triangles: 8_000_000 }, LIMITS)).toEqual([]);
  expect(overLimits({ drawCalls: 201, triangles: 1 }, LIMITS)).toEqual(['201 draw calls, and the limit is 200']);
  expect(overLimits({ drawCalls: 1, triangles: 8_000_001 }, LIMITS)).toHaveLength(1);
});

test('a lower limit fails what passes today, and no option loosens a limit', () => {
  const today = { drawCalls: 185, triangles: 6_610_000 };
  expect(overLimits(today, LIMITS)).toEqual([]);
  expect(overLimits(today, limitsFrom(['--draw-calls', '100']))).toHaveLength(1);
  expect(overLimits(today, limitsFrom(['--draw-calls', '100', '--triangles', '5000000']))).toHaveLength(2);
  for (const args of [['--draw-calls', '300'], ['--draw-calls'], ['--draw-calls', 'x'], ['--fps', '30']]) {
    expect(() => limitsFrom(args)).toThrow(/can only be lower|Unknown option/);
  }
});
