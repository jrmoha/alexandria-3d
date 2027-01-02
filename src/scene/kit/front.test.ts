import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { facadesSchema } from '../../shared/facades.ts';
import { distToLine, inRing, type Pt } from '../../shared/geometry.ts';
import { areaSchema } from '../../shared/schema.ts';
import { arrange } from '../arrange.ts';
import { dress } from '../dress.ts';
import { rounded } from '../walls.ts';
import type { Box } from '../details.ts';
import { buildFront, inSight } from './front.ts';
import { balconySpans } from './layout.ts';
import type { PieceKind } from './street.ts';

const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const area = areaSchema.parse(read('public/data/raml.json'));
const { buildings } = area;
const { facades } = facadesSchema.parse(read('public/data/facades.json'));
const dressed = dress(buildings, facades);
const others = (id: string) => buildings.filter((o) => o.id !== id);
const fronts = dressed.map((d) => ({ ...d, ...buildFront(d.building, d.facade, others(d.building.id)) }));

test('fronts are the same every time and stay within budget', () => {
  const { building, facade, boxes, parts, shades, pieces, marks, cables, plates } = fronts[3]!;
  expect(buildFront(building, facade, others(building.id))).toEqual({ boxes, parts, shades, pieces, marks, cables, plates });
  // As the map draws them: shops have fronts of their own, so the boxes behind those aren't there.
  const { dressed: shown, fronts: shops } = arrange(area, facades);
  const drawn = shown.reduce((n, d) => n + buildFront(d.building, d.facade, others(d.building.id), shops.tall, shops.bare).boxes.length, 0);
  expect(drawn).toBeGreaterThan(50_000);
  expect(drawn).toBeLessThan(75_000);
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

/** How wide the kit's balconies are, and how far out they reach. */
const BALCONIES: Partial<Record<PieceKind, { wide: number; out: number }>> = {
  'iron-balcony/long': { wide: 9.6, out: 1 }, 'iron-balcony/short': { wide: 7.5, out: 1 }, 'iron-balcony/single': { wide: 2.8, out: 1 },
  'stone-balcony/curved': { wide: 1.7, out: 0.6 }, 'stone-balcony/straight': { wide: 3, out: 0.85 },
};
/** Their balconies come from photos. New Capry's go around the house and meet at its corners on purpose. */
const FROM_PHOTOS = ['way/1071216936', 'way/1113132943', 'way/1181773835', 'way/614226126'];

test('no air conditioner hangs in a balcony of the wall around the corner', () => {
  // Each of these had one that stuck into the other wall's balcony.
  const places: [string, number, number, number][] = [['way/1162853378', 67.7, 4.3, 427.3], ['gob/8G3F5VXX+CP6P', -48.6, 4.3, 206.5], ['gob/8G3F6W22+GW3P', 239.2, 12.4, -105.3], ['gob/8G3F5WW2+FR57', 213.9, 8.4, 466.4],
    ['gob/8G3F5VWX+M9V5', -137.93, 8.35, 405.96], ['gob/8G3F6W24+4PHP', 680.39, 16.75, 1.42]];
  for (const [id, x, y, z] of places) {
    const near = fronts.find((f) => f.building.id === id)!.parts.filter((p) => p.kind === 'cooler' && Math.hypot(p.at[0] - x, p.at[1] - y, p.at[2] - z) < 0.5);
    expect(near, id).toEqual([]);
  }
});

test('balconies of one house do not go through each other, except on fronts from photos', () => {
  type Floor = { at: Box['at']; turn: number; wide: number; from: number; to: number; low: number; high: number };
  const cornersOf = ({ at, turn, wide, from, to }: Floor) => [[-1, from], [1, from], [1, to], [-1, to]].map(([i, out]) => [
    at[0] + ((i! * wide) / 2) * Math.cos(turn) + out! * Math.sin(turn), at[2] - ((i! * wide) / 2) * Math.sin(turn) + out! * Math.cos(turn),
  ] as Pt);
  // Two rectangles are apart if a line along one of their sides fits between them. Up to 3 cm is a touch.
  const apart = (p: Pt[], q: Pt[]) => [p, q].some((r) => [0, 1].some((e) => {
    const side = [r[e + 1]![0] - r[e]![0], r[e + 1]![1] - r[e]![1]] as const;
    const along = (corners: Pt[]) => corners.map((c) => (c[0] * side[0] + c[1] * side[1]) / Math.hypot(...side));
    const [u, v] = [along(p), along(q)];
    return Math.min(Math.max(...u) - Math.min(...v), Math.max(...v) - Math.min(...u)) < 0.03;
  }));
  let floors = 0;
  let kit = 0;
  const bad = new Set<string>();
  for (const { building, boxes, pieces } of fronts) {
    const all: Floor[] = [
      ...boxes.filter((b) => b.size[1] === 0.14 && [0.5, 0.95, 1.4].includes(b.size[2])).map((b) => ({ at: b.at, turn: b.turn, wide: b.size[0], from: -b.size[2] / 2, to: b.size[2] / 2, low: b.at[1] - 0.07, high: b.at[1] + 2 })),
      ...pieces.flatMap((p) => {
        const size = BALCONIES[p.kind];
        return size ? [{ at: p.at, turn: p.turn, wide: p.scale[0] * size.wide, from: 0.02, to: size.out, low: p.at[1] - 0.1, high: p.at[1] + 1 }] : [];
      }),
    ];
    floors += all.length;
    kit += pieces.filter((p) => BALCONIES[p.kind]).length;
    const shapes = all.map(cornersOf);
    all.forEach((a, i) => all.slice(i + 1).forEach((b, k) => {
      if (Math.abs(a.turn - b.turn) < 0.01 || a.high < b.low || b.high < a.low) return;
      if (!apart(shapes[i]!, shapes[i + 1 + k]!)) bad.add(building.id);
    }));
  }
  expect(kit).toBeGreaterThan(800);
  expect(floors).toBeGreaterThan(17_000);
  expect([...bad].toSorted()).toEqual(FROM_PHOTOS);
});
