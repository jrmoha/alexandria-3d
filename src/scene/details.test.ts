import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing, type Pt } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { distToTram } from '../shared/tram.ts';
import { awnings, roofItems, seaSteps, seaWall } from './details.ts';
import { shopSigns, streetLabels } from './labels.ts';
import { createRoads, joinRoads, manholes, roadPaint, sidewalks } from './pavement.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));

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
  const covered = [...slabs, ...curbs, ...fills].filter((s) => onRoad([s.at[0], s.at[2]], null, -0.15));
  expect(covered).toEqual([]);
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
  const open = [...area.greens.map((g) => g.outer), ...area.sea];
  expect(fills.filter(({ at }) => open.some((r) => inRing([at[0], at[2]], r)))).toEqual([]);
  expect(fills.filter(({ at }) => distToTram([at[0], at[2]], area) < 1.5)).toEqual([]);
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
