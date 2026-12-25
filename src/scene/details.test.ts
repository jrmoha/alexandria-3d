import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing, type Pt } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { awnings, facadeBoxes, roofItems, seaWall } from './details.ts';
import { shopSigns, streetLabels } from './labels.ts';
import { createRoads, roadPaint, sidewalks } from './pavement.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
const boxes = area.buildings.map((b) => ({ b, list: facadeBoxes(b, area.buildings.filter((o) => o !== b)) }));

test('details are the same every time and stay within budget', () => {
  const again = facadeBoxes(area.buildings[3]!, area.buildings.filter((_, i) => i !== 3));
  expect(again).toEqual(boxes[3]!.list);
  const count = boxes.reduce((n, x) => n + x.list.length, 0);
  expect(count).toBeGreaterThan(5000);
  expect(count).toBeLessThan(50_000);
});

test('balconies hang above the street and never poke into another building', () => {
  for (const { b, list } of boxes) {
    for (const box of list) {
      if (box.size[2] < 0.9 || box.at[1] > b.height) continue;
      expect(box.at[1]).toBeGreaterThan(6);
      expect(area.buildings.some((o) => o !== b && inRing([box.at[0], box.at[2]], o.outer))).toBe(false);
    }
  }
});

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
