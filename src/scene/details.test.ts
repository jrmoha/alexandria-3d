import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing, type Pt } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { awnings, roofItems, seaWall } from './details.ts';
import { shopSigns, streetLabels } from './labels.ts';
import { createRoads, roadPaint, sidewalks } from './pavement.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));

test('roof items stand on their roof', () => {
  const { tanks, dishes, rooms } = roofItems(area.buildings);
  for (const { at } of [...tanks, ...dishes, ...rooms]) {
    expect(area.buildings.some((b) => inRing([at[0], at[2]], b.outer))).toBe(true);
  }
});

test('awnings hang below the signs and above your head', () => {
  const list = awnings(shopSigns(area));
  expect(list.length).toBeGreaterThan(300);
  for (const { at } of list) expect(at[1]).toBeGreaterThan(2.2);
});

test('sidewalks and curbs never cover a road', () => {
  const { onRoad } = createRoads(area);
  const { slabs, curbs } = sidewalks(area);
  expect(slabs.length).toBeGreaterThan(200);
  const covered = [...slabs, ...curbs].filter((s) => onRoad([s.at[0], s.at[2]], null, -0.15));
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

test('the sea wall follows the shore on the water side', () => {
  const wall = seaWall(area);
  expect(wall.length).toBeGreaterThan(10);
  for (const { at } of wall) {
    const p: Pt = [at[0], at[2]];
    expect(Math.min(...area.sea.map((r) => distToLine(p, [...r, r[0]!])))).toBeLessThan(0.4);
    expect(area.sea.some((r) => inRing(p, r))).toBe(true);
  }
});
