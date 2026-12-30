import { GROUNDS } from './groundsPlace.ts';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing, insideAny, nearBox, type Pt } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { distToTram } from '../shared/tram.ts';
import { awnings, roofItems, seaSteps, seaWall } from './details.ts';
import { edgeLines } from './edgeLines.ts';
import { shopSigns, streetLabels } from './labels.ts';
import { createRoads, joinRoads, manholes, overlaps, roadPaint } from './pavement.ts';
import { sidewalks, type Slab } from './sidewalks.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));

const middle = ({ near: [a, b], far: [d, c] }: Slab): Pt => [(a[0] + b[0] + c[0] + d[0]) / 4, (a[1] + b[1] + c[1] + d[1]) / 4];

test('roof items stand on their roof', () => {
  const { tanks, dishes, rooms, lofts } = roofItems(area.buildings);
  expect(lofts.length).toBeGreaterThan(20);
  for (const { at } of [...tanks, ...dishes, ...rooms, ...lofts]) {
    expect(area.buildings.some((b) => inRing([at[0], at[2]], b.outer))).toBe(true);
  }
});

test('awnings hang below the signs and above your head', () => {
  const list = awnings(shopSigns(area));
  expect(list.length).toBeGreaterThan(200);
  for (const { at } of list) expect(at[1]).toBeGreaterThan(2);
});

test('sidewalks and curbs never cover a road', () => {
  const { onRoad } = createRoads(area);
  const { slabs, curbs, fills } = sidewalks(area);
  expect(slabs.length).toBeGreaterThan(200);
  expect(fills.length).toBeGreaterThan(200);
  const spots = [...slabs, ...fills].flatMap((s) => [middle(s), ...s.near, ...s.far]);
  expect([...spots, ...curbs.map(({ at }): Pt => [at[0], at[2]])].filter((p) => onRoad(p, null, -0.15))).toEqual([]);
});

/** Two roads that cross at an angle, far from anything else. */
const crossing = (trees: Pt[]) => {
  const road = (id: string, line: Pt[]) => ({ id, name: id, kind: 'minor' as const, width: 6, line });
  return { ...area, buildings: [], greens: [], squares: [], places: [], trees, sea: [], tram: undefined, streets: [road('a', [[0, 0], [60, 0]]), road('b', [[13, -40], [43, 40]])] } as unknown as typeof area;
};
/** Where the edges of both roads cross, 3 m from each middle. */
const tips = [-3, 3].flatMap((z) => [-1, 1].map((s): Pt => [28 + z * (30 / 80) + s * 3 * Math.hypot(1, 30 / 80), z]));
const curbEnds = (map: typeof area) => sidewalks(map).curbs.flatMap(({ at, size, turn }) =>
  [1, -1].map((k): Pt => [at[0] + (Math.cos(turn) * size[0] * k) / 2, at[2] - (Math.sin(turn) * size[0] * k) / 2]));
const away = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]);

test('curbs of two roads go round the corner together, without a gap', () => {
  const map = crossing([]);
  const { corners } = sidewalks(map);
  expect(corners).toHaveLength(4);
  const ends = curbEnds(map);
  for (const tip of tips) {
    expect(Math.min(...ends.map((p) => away(p, tip)))).toBeGreaterThan(0.6);
    const { ring } = corners.toSorted((a, b) => away(a.ring[0]!, tip) - away(b.ring[0]!, tip))[0]!;
    // Every spot on the curve has a curb beside it.
    for (const p of ring.slice(2, -1)) expect(Math.min(...ends.map((e) => away(e, p)))).toBeLessThan(0.8);
  }
});

test('a corner with a tree on it stays sharp, and its curbs still meet', () => {
  const map = crossing(tips.map(([x, z]): Pt => [x + Math.sign(x - 28) * 0.3, z + Math.sign(z) * 0.3]));
  expect(sidewalks(map).corners).toEqual([]);
  for (const tip of tips) expect(curbEnds(map).filter((p) => away(p, tip) < 0.4).length).toBeGreaterThanOrEqual(2);
});

test('round corners stay clear of walls, trees and other curbs', () => {
  const { corners, slabs, fills, curbs } = sidewalks(area);
  expect(corners.length).toBeGreaterThan(300);
  const boxed = corners.map(({ ring }) => ({ ring, near: nearBox(ring) }));
  const inside = (p: Pt) => boxed.some(({ ring, near }) => near(p) && inRing(p, ring) && distToLine(p, [...ring, ring[0]!]) > 0.12);
  expect([...slabs, ...fills].map(middle).filter(inside)).toEqual([]);
  expect(curbs.map(({ at }): Pt => [at[0], at[2]]).filter(inside)).toEqual([]);
  expect(area.trees.filter(inside)).toEqual([]);
  expect(corners.flatMap((c) => c.ring).filter(insideAny(area.buildings.map((b) => b.outer)))).toEqual([]);
});

test('paint lies on roads and leaves the street names free', () => {
  const names = streetLabels(area);
  const { onRoad } = createRoads(area);
  const paint = roadPaint(area, names);
  expect(paint.length).toBeGreaterThan(300);
  expect(paint.filter((p) => !onRoad(p.at, null))).toEqual([]);
  const dashes = paint.filter((p) => p.length === 2.6);
  expect(dashes.filter((p) => names.some((n) => Math.hypot(n.at[0] - p.at[0], n.at[2] - p.at[1]) < 1.4))).toEqual([]);
});

test('no two stripes of a crossing lie on each other', () => {
  const stripes = roadPaint(area, streetLabels(area)).filter((p) => p.length === 2.8);
  expect(stripes.length).toBeGreaterThan(300);
  const on = stripes.flatMap((a, i) => stripes.slice(i + 1).filter((b) => overlaps(a, b)).map((b) => [a.at, b.at]));
  expect(on).toEqual([]);
  // Turned by 45 degrees, a corner reaches between two sides that don't touch.
  const flat = { at: [0, 0] as Pt, dir: [1, 0] as Pt, length: 2, width: 1 };
  expect(overlaps(flat, { ...flat, at: [0, 1.1] })).toBe(false);
  expect(overlaps(flat, { ...flat, at: [0, 1.1], dir: [Math.SQRT1_2, Math.SQRT1_2] })).toBe(true);
});

test('white edge lines run beside a curb, on the road, and none is a stray bit', () => {
  const { onRoad } = createRoads(area);
  const lines = edgeLines(area);
  expect(lines.reduce((sum, l) => sum + l.length, 0)).toBeGreaterThan(5000);
  const { corners, curbs } = sidewalks(area);
  const bits = corners.map(({ ring }) => ({ ring, near: nearBox(ring) }));
  expect(lines.filter(({ at }) => !onRoad(at, null) && !bits.some((c) => c.near(at) && inRing(at, c.ring)))).toEqual([]);
  // Spots along each line, and the curbs in the squares around them.
  const square = ([x, z]: Pt) => `${Math.floor(x / 3)},${Math.floor(z / 3)}`;
  const near = new Map<string, Pt[]>();
  for (const { at: [x, , z] } of curbs) near.set(square([x, z]), [...(near.get(square([x, z])) ?? []), [x, z]]);
  const alone = lines.flatMap(({ at, dir, length }) => [-0.5, 0, 0.5].map((k): Pt => [at[0] + dir[0] * length * k, at[1] + dir[1] * length * k])).filter((p) =>
    ![-3, 0, 3].some((i) => [-3, 0, 3].some((j) => near.get(square([p[0] + i, p[1] + j]))?.some((c) => Math.hypot(c[0] - p[0], c[1] - p[1]) < 1.2))));
  expect(alone).toEqual([]);
});

test('joining road pieces keeps every meter of road', () => {
  const meters = (streets: { line: Pt[] }[]) => streets.reduce((sum, { line }) =>
    sum + line.slice(1).reduce((s, b, i) => s + Math.hypot(b[0] - line[i]![0], b[1] - line[i]![1]), 0), 0);
  const roads = area.streets.filter((s) => s.kind !== 'foot');
  const joined = joinRoads(area.streets);
  expect(joined.length).toBeLessThan(roads.length);
  expect(meters(joined)).toBeCloseTo(meters(roads), 6);
});

test('paving behind the sidewalk stays off the tram, gardens and sea', () => {
  const { fills } = sidewalks(area);
  const yards = [...GROUNDS.values()].map((g) => g.outer);
  const deep = fills.filter((f) => Math.hypot(f.far[0][0] - f.near[0][0], f.far[0][1] - f.near[0][1]) > 3.5 && yards.some((r) => inRing(middle(f), r) && distToLine(middle(f), [...r, r[0]!]) > 0.5));
  expect(deep).toEqual([]);
  const open = [...area.greens.map((g) => g.outer), ...area.sea];
  // A strip of a few centimeters where the paving ends may touch the grass.
  expect(fills.map(middle).filter((p) => open.some((r) => inRing(p, r) && distToLine(p, [...r, r[0]!]) > 0.1))).toEqual([]);
  expect(fills.map(middle).filter((p) => distToTram(p, area) < 1.5)).toEqual([]);
});

test('the stone blocks lie in the water, not on the walkway', () => {
  const blocks = seaSteps(area);
  expect(blocks.length).toBeGreaterThan(200);
  const { minX, maxX, minZ, maxZ } = area.bounds;
  const inside = blocks.filter(({ at: [x, , z] }) => x > minX + 6 && x < maxX - 6 && z > minZ + 6 && z < maxZ - 6);
  const dry = inside.filter(({ at }) => !area.sea.some((r) => inRing([at[0], at[2]], r)));
  expect(dry.length / inside.length).toBeLessThan(0.02);
});

test('manholes lie on roads', () => {
  const { onRoad } = createRoads(area);
  expect(manholes(area).length).toBeGreaterThan(20);
  expect(manholes(area).filter((p) => !onRoad(p, null))).toEqual([]);
});

test('the sea wall follows the shore on the water side', () => {
  const wall = seaWall(area);
  expect(wall.length).toBeGreaterThan(10);
  for (const { at } of wall) {
    const p: Pt = [at[0], at[2]];
    expect(Math.min(...area.sea.map((r) => distToLine(p, [...r, r[0]!])))).toBeLessThan(0.4);
    expect(area.sea.some((r) => inRing(p, r))).toBe(true);
  }
});
