import { expect, test } from 'vitest';
import { heaviest, LIMITS, limitsFrom, overLimits, problemsIn, type Seen, worstPlaces } from './budget.ts';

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

const view = (x: number, yaw: number, drawCalls: number, triangles: number): Seen => ({ at: [x, 0], yaw, drawCalls, triangles });

test('draw calls and triangles each have their own heaviest view, and a lower limit fails there', () => {
  const night = [view(1, 0, 150, 9), view(2, 0, 188, 5), view(2, 1, 160, 7)];
  const most = heaviest(night);
  expect(most.drawCalls).toEqual(night[1]);
  expect(most.triangles).toEqual(night[0]);
  const counted = { drawCalls: most.drawCalls.drawCalls, triangles: most.triangles.triangles };
  expect(overLimits(counted, LIMITS)).toEqual([]);
  expect(overLimits(counted, limitsFrom(['--draw-calls', '187']))).toEqual(['188 draw calls, and the limit is 187']);
});

test('the places for another look at night are the worst by draw calls and by triangles, each only once', () => {
  const seen = [view(1, 0, 180, 1), view(1, 1, 179, 9), view(2, 0, 170, 2), view(3, 0, 100, 8), view(4, 0, 90, 3)];
  expect(worstPlaces(seen, 3)).toEqual([[1, 0], [3, 0], [2, 0]]);
  expect(worstPlaces(seen, 12)).toHaveLength(4);
});

test('the check fails when only one list is over a limit, with the extension or without it', () => {
  const [fine, many, heavy] = [[view(1, 0, 190, 7_900_000)], [view(1, 0, 190, 7_900_000), view(1, 1, 201, 5)], [view(1, 0, 190, 8_000_001)]];
  expect(problemsIn({ 'at night': fine, 'without the extension': fine }, LIMITS)).toEqual([]);
  expect(problemsIn({ 'at night': fine, 'without the extension': many }, LIMITS)).toEqual(['without the extension 201 draw calls, and the limit is 200']);
  expect(problemsIn({ 'at night': heavy, 'without the extension': fine }, LIMITS)).toEqual(['at night 8,000,001 triangles, and the limit is 8,000,000']);
});
