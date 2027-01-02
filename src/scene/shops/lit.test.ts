import { expect, test } from 'vitest';
import type { Label } from '../labels.ts';
import { isLit, kioskLight, lightPools, litSigns, toneOf, TONES } from './lit.ts';
import type { Shop } from './plan.ts';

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

test('every shop has its own light, from warm to cool, and the ground gets the light of the window', () => {
  const shops = Array.from({ length: 997 }, (_, i): Shop => ({
    kind: 'clothes', at: [i * 10, 0, 0], size: [4, 3], turn: 0, color: '#fff', seed: i / 997, shutter: 'none', look: 0, wall: 0, upper: false,
  })).filter(isLit);
  expect(lightPools(shops, []).map((p) => p.tone)).toEqual(shops.map(toneOf));
  for (const from of [0, 0.25, 0.5, 0.75]) {
    const share = shops.filter((s) => toneOf(s) >= from && toneOf(s) < from + 0.25).length / shops.length;
    expect(share).toBeGreaterThan(0.15);
  }
  const [warm, cool] = TONES;
  expect(warm[0]).toBeGreaterThan(warm[2]);
  expect(cool[2]).toBeGreaterThan(cool[0]);
});

test('some signs shine at night, and only those over a shop with its lights on', () => {
  const shops = Array.from({ length: 500 }, (_, i): Shop => ({
    kind: 'clothes', at: [i * 10, 0, 0], size: [4, 3], turn: 0, color: '#fff', seed: i / 500, shutter: 'none', look: 0, wall: 0, upper: false,
  }));
  const signs = shops.map(({ at }, i): Label => ({ id: `s${i}`, name: 'A', kind: 'shop', at: [at[0] + 0.5, 3, 0.2], turn: 0, size: 0.5, maxWidth: 3 }));
  const lit = litSigns([...signs, { ...signs[0]!, id: 'far', at: [-50, 3, 0] }, ...signs.map((s) => ({ ...s, id: `blade/${s.id}`, kind: 'blade' as const }))], shops);
  expect([...lit].every((id) => isLit(shops[Number(id.slice(1))]!))).toBe(true);
  const open = shops.filter(isLit).length;
  expect(lit.size / open).toBeGreaterThan(0.4);
  expect(lit.size / open).toBeLessThan(0.8);
});

test('a shop with a row of windows lights the ground in front of all of them, once, and its sign', () => {
  const part = (x: number, wide: number, rest: Partial<Shop>): Shop => ({
    kind: 'cafe', at: [x, 0, 5], size: [wide, 3], turn: 0, color: '#fff', seed: 0.5, shutter: 'none', look: 0, wall: 0, upper: false, ...rest,
  });
  const pools = lightPools([part(0, 2, {}), part(-3, 2, { upper: true, part: true }), part(-6, 4, { upper: true, part: true }), part(20, 2, {})], []);
  // From the right side of the door at 1 to the left side of the last window at -8.
  expect(pools.map(({ at, wide }) => [...at, wide - 2.4].map((n) => Number(n.toFixed(6))))).toEqual([[-3.5, 5, 9], [20, 5, 2]]);
  const sign: Label = { id: 'wide', name: 'A', kind: 'shop', at: [-3.5, 3, 5.2], turn: 0, size: 0.5, maxWidth: 8 };
  const shops = (seed: number) => [part(0, 2, { seed }), part(-6, 4, { seed, upper: true, part: true })];
  const shines = Array.from({ length: 50 }, (_, i) => litSigns([sign], shops(i / 50)).size);
  expect(new Set(shines)).toEqual(new Set([0, 1]));
  expect(litSigns([{ ...sign, at: [-9, 3, 5.2] }], shops(shines.indexOf(1) / 50)).size).toBe(0);
});

test('a door between two windows lights the ground in front of all three', () => {
  const turn = Math.PI / 2;
  // Facing east, the wall runs along z.
  const door: Shop = { kind: 'cafe', at: [5, 0, 20], size: [2, 3], turn, color: '#fff', seed: 0.5, shutter: 'none', look: 0, wall: 0, upper: false };
  expect(isLit(door)).toBe(true);
  const [pool, ...more] = lightPools([door, { ...door, part: true, upper: true, at: [5, 0, 17], size: [3, 2] }, { ...door, part: true, upper: true, at: [5, 0, 23], size: [3, 2] }], []);
  expect(more).toEqual([]);
  expect(pool!.at[0]).toBeCloseTo(5);
  expect(pool!.at[1]).toBeCloseTo(20);
  expect(pool!.wide).toBeCloseTo(9 + 2.4);
});
