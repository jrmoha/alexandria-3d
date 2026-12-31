import { expect, test } from 'vitest';
import type { Shade } from './front.ts';
import { roofed } from './roofed.ts';
import type { Mark } from './wear.ts';

const mark = (kind: Mark['kind']): Mark => ({
  kind, at: [10, 4, 5], dir: [1, 0], size: [20, 3], strength: 1, seed: 1, color: 0, cells: { from: [0, 0], size: [1, 1], window: [0, 0, 0] },
});
const balcony = (from: number, to: number, y: number, z = 5): Shade => ({ from: [10 + from, y, z], to: [10 + to, y, z], drop: 1.5, dark: 1 });

test('a mark is cut at the balconies over it, and its stretches still cover all of it', () => {
  const found = roofed([mark('run')], [balcony(4, 7, 6), balcony(12, 15, 6.5)]);
  expect(found.map(({ from, to }) => [from * 20, to * 20].map((n) => Math.round(n * 100) / 100))).toEqual([[0, 3.85], [3.85, 7.15], [7.15, 11.85], [11.85, 15.15], [15.15, 20]]);
  expect(found.map(({ roof }) => roof[2])).toEqual([-9, 2, -9, 2.5, -9]);
  expect(found.every((s) => s.mark === found[0]!.mark)).toBe(true);
});

test('balconies of another wall, far above or below, and marks that are not rain change nothing', () => {
  for (const other of [balcony(4, 7, 6, 9), balcony(4, 7, 9), balcony(4, 7, 3.9)]) expect(roofed([mark('dirt')], [other])).toHaveLength(1);
  expect(roofed([mark('bare')], [balcony(4, 7, 6)])).toHaveLength(1);
});
