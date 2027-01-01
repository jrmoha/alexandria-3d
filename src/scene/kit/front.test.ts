import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { facadesSchema } from '../../shared/facades.ts';
import { distToLine, inRing, type Pt } from '../../shared/geometry.ts';
import { areaSchema } from '../../shared/schema.ts';
import { dress } from '../dress.ts';
import { rounded } from '../walls.ts';
import type { Box } from '../details.ts';
import { buildFront, inSight } from './front.ts';
import { balconySpans } from './layout.ts';

const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const { buildings } = areaSchema.parse(read('public/data/raml.json'));
const dressed = dress(buildings, facadesSchema.parse(read('public/data/facades.json')).facades);
const others = (id: string) => buildings.filter((o) => o.id !== id);
const fronts = dressed.map((d) => ({ ...d, ...buildFront(d.building, d.facade, others(d.building.id)) }));

test('fronts are the same every time and stay within budget', () => {
  const { building, facade, boxes, parts, shades, pieces, marks, cables, plates } = fronts[3]!;
  expect(buildFront(building, facade, others(building.id))).toEqual({ boxes, parts, shades, pieces, marks, cables, plates });
  expect(fronts.reduce((n, f) => n + f.boxes.length, 0)).toBeLessThan(75_000);
  const count = fronts.reduce((n, f) => n + f.parts.length, 0);
  expect(count).toBeGreaterThan(20_000);
  expect(count).toBeLessThan(290_000);
});

test('parts stay on their own wall and out of other buildings', () => {
  for (const { building, parts } of fronts) {
    const ring = [...building.outer, building.outer[0]!];
    const near = others(building.id).filter((o) => distToLine(building.outer[0]!, o.outer) < 90);
    const bad = parts.filter(({ at: [x, , z] }) => distToLine([x, z], ring) > 1.6 || near.some((o) => inRing([x, z] as Pt, o.outer)));
    expect(bad.map((p) => `${building.id} ${p.kind}`)).toEqual([]);
  }
});

test('nothing sticks out where people walk', () => {
  for (const { building, facade, boxes, parts } of fronts) {
    if (building.height < 6) continue;
    const low = [...boxes.filter((b) => b.size[2] > 0.4 && b.at[1] - b.size[1] / 2 < 2.6), ...parts.filter((p) => p.kind === 'bracket' && p.at[1] < 3)];
    expect(low.map(() => `${building.id} ${facade.source}`)).toEqual([]);
  }
});

test('balconies cover the bays they should', () => {
  expect(balconySpans('every', 3, 10)).toEqual([[0, 1], [1, 1], [2, 1]]);
  expect(balconySpans('center', 5, 17)).toEqual([[1, 3]]);
  expect(balconySpans('ends', 6, 20)).toEqual([]);
  expect(balconySpans('none', 6, 20)).toEqual([]);
});

test('rounded corners stay inside the real outline', () => {
  const square = { ...buildings[0]!, outer: [[0, 0], [20, 0], [20, 20], [0, 20]] as Pt[] };
  const { outer } = rounded(square, 3);
  expect(outer).toHaveLength(16);
  for (const [x, z] of outer) {
    expect(Math.min(x, z)).toBeGreaterThan(-1e-6);
    expect(Math.max(x, z)).toBeLessThan(20 + 1e-6);
    expect(Math.hypot(x, z)).toBeGreaterThan(1);
  }
});

test('boxes are only left out when they are completely inside another one or inside their own house', () => {
  const house = { id: 'x', height: 10, outer: [[0, 0], [20, 0], [20, 10], [0, 10]], holes: [] } as unknown as Parameters<typeof inSight>[1];
  const box = (x: number, y: number, z: number, size: Box['size'], more: Partial<Box> = {}): Box => ({ at: [x, y, z], size, turn: 0, color: 1, ...more });
  const ledge = box(10, 5, -0.5, [6, 0.4, 1]);
  const kept = (...boxes: Box[]) => inSight([ledge, ...boxes], house).length - 1;
  expect(kept(box(10, 5, -0.5, [2, 0.2, 0.4]))).toBe(0);
  expect(kept(box(10, 5, -0.5, [2, 0.5, 0.4]))).toBe(1);
  expect(kept(box(12.5, 5, -0.5, [2, 0.2, 0.4]))).toBe(1);
  expect(kept(box(10, 5, -0.5, [2, 0.2, 0.4], { tilt: 0.3 }))).toBe(1);
  // Turned a quarter, it sticks out to the front.
  expect(kept(box(10, 5, -0.5, [2, 0.2, 0.4], { turn: Math.PI / 2 }))).toBe(1);
  expect(inSight([ledge, { ...ledge }], house)).toHaveLength(1);
  // In the house, above its roof, and with a side in its wall.
  expect(kept(box(10, 5, 5, [1, 1, 1]))).toBe(0);
  expect(kept(box(10, 10, 5, [1, 1, 1]))).toBe(1);
  expect(kept(box(10, 8, 0.4, [1, 1, 1]))).toBe(1);
  // A ledge in a recess is longer than its wall, so its ends are in the house.
  const recess = { ...house, outer: [[0, 0], [5, 0], [5, 3], [15, 3], [15, 0], [20, 0], [20, 10], [0, 10]] } as typeof house;
  expect(inSight([box(10, 4, 2.91, [10.1, 0.16, 0.2])], recess)).toHaveLength(1);
  expect(inSight([box(10, 4, 5, [10.1, 0.16, 0.2])], recess)).toHaveLength(0);
  expect(inSight([box(10, 5, 5, [1, 1, 1])], { ...house, holes: [[[8, 3], [12, 3], [12, 7], [8, 7]]] })).toHaveLength(1);
});

test('a house keeps its balconies when its wall gets the kit', () => {
  // The neighbor of this one starts 1.1 m in front of the last balcony's end, and the balcony is 0.95 m deep.
  const { boxes } = fronts.find((f) => f.building.id === 'way/1328553978')!;
  const wide = boxes.filter((b) => Math.abs(b.size[0] - 9.55) < 0.1 && Math.abs(b.size[2] - 0.95) < 0.01 && Math.abs(b.size[1] - 0.14) < 0.01);
  expect(wide.length).toBeGreaterThanOrEqual(3);
});

test('balconies of one house do not go through each other at an inner corner of walls with the kit', () => {
  // These four had it: two walls with an inner corner between them, and a balcony on each.
  const slabsOf = (id: string) => {
    const { boxes, pieces } = fronts.find((f) => f.building.id === id)!;
    const old = boxes.filter((b) => b.size[1] === 0.14 && b.size[2] === 0.95).map((b) => ({ at: b.at, turn: b.turn, wide: b.size[0], from: -0.475, to: 0.475, low: b.at[1] - 0.07, high: b.at[1] + 2 }));
    const kit = pieces.filter((p) => p.kind.startsWith('iron-balcony/single')).map((p) => ({ at: p.at, turn: p.turn, wide: p.scale[0] * 2.8, from: 0.02, to: 1, low: p.at[1] - 0.1, high: p.at[1] + 1 }));
    return [...old, ...kit];
  };
  let seen = 0;
  for (const id of ['way/1162853376', 'way/1162853379', 'gob/8G3F5WW2+G9M9', 'gob/8G3F6W22+3446']) {
    const slabs = slabsOf(id);
    for (const a of slabs) for (const b of slabs) {
      if (Math.abs(a.turn - b.turn) < 0.01 || a.high < b.low || b.high < a.low) continue;
      seen++;
      const spots = [...Array(21).keys()].flatMap((i) => [0, 0.5, 1].map((t) => [(i / 20 - 0.5) * a.wide, a.from + (a.to - a.from) * t] as const));
      const through = spots.some(([s, o]) => {
        const [dx, dz] = [a.at[0] + s * Math.cos(a.turn) + o * Math.sin(a.turn) - b.at[0], a.at[2] - s * Math.sin(a.turn) + o * Math.cos(a.turn) - b.at[2]];
        const [along, out] = [dx * Math.cos(b.turn) - dz * Math.sin(b.turn), dx * Math.sin(b.turn) + dz * Math.cos(b.turn)];
        return Math.abs(along) < b.wide / 2 - 0.01 && out > b.from + 0.01 && out < b.to - 0.01;
      });
      expect(through, `${id} at ${a.at.map((v) => v.toFixed(1)).join()}`).toBe(false);
    }
  }
  expect(seen).toBeGreaterThan(10);
});
