import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { createCollider } from '../player/collision.ts';
import { lampPositions } from '../scene/lampPositions.ts';
import { GROUNDS } from '../scene/groundsPlace.ts';
import { benches, benchFloor, walkerAt, walkers } from './people.ts';
import { carOutline, createTraffic, parkedCars } from './traffic.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
const parked = parkedCars(area, lampPositions(area));

test('cars stay out of buildings and near a road, and traffic never locks up', () => {
  const traffic = createTraffic(area, 26);
  const roads = area.streets.filter((s) => s.kind !== 'foot');
  let moved = 0;
  for (let i = 0; i < 30 * 180; i++) {
    traffic.step(1 / 30, []);
    if (i % 30) continue;
    for (const car of traffic.cars) {
      const { at } = traffic.placed(car);
      // A car's center may graze a corner by a few centimeters where a street is very narrow.
      expect(area.buildings.some((b) => inRing(at, b.outer) && distToLine(at, [...b.outer, b.outer[0]!]) > 0.1)).toBe(false);
      expect(roads.some((r) => distToLine(at, r.line) < r.width / 2 + 1)).toBe(true);
      if (i > 30 * 150) moved += car.speed;
    }
  }
  expect(moved / (26 * 30)).toBeGreaterThan(2.5);
});

test('a car stops for someone standing in front of it', () => {
  const traffic = createTraffic(area, 1);
  const car = traffic.cars[0]!;
  for (let i = 0; i < 90; i++) traffic.step(1 / 30, []);
  const { at, turn } = traffic.placed(car);
  const person: [number, number] = [at[0] + Math.sin(turn) * 10, at[1] + Math.cos(turn) * 10];
  for (let i = 0; i < 300; i++) traffic.step(1 / 30, [person]);
  const after = traffic.placed(car).at;
  if (Math.hypot(after[0] - at[0], after[1] - at[1]) < 10) expect(car.speed).toBe(0);
});

test('parked cars leave room to walk and never trap the player at the start', () => {
  expect(parked.length).toBeGreaterThan(30);
  const collider = createCollider(area, parked.map(carOutline));
  expect(collider.isFree(area.spawn.at)).toBe(true);
  expect(collider.isFree(parked[0]!.at) && collider.isFree(carOutline(parked[0]!)[0]!)).toBe(false);
});

test('people never walk through a building, into the sea or through a parked car', () => {
  const outlines = parked.map(carOutline);
  const people = walkers(area, 90, outlines);
  expect(people).toHaveLength(90);
  expect(new Set(people.map((p) => p.a.join())).size).toBeGreaterThan(25);
  for (const w of people) {
    for (let t = 0; t < 120; t += 1.5) {
      const { at } = walkerAt(w, t);
      expect(area.buildings.some((b) => inRing(at, b.outer))).toBe(false);
      expect(area.sea.some((s) => inRing(at, s))).toBe(false);
      expect(outlines.some((o) => inRing(at, o))).toBe(false);
    }
  }
});

test('benches stand clear of roads and paths', () => {
  const list = benches(area);
  expect(list.length).toBeGreaterThan(10);
  const yards = [...GROUNDS.values()].filter((g) => g.kind === 'yard').map((g) => g.outer);
  expect(list.filter(({ at }) => yards.some((y) => inRing(at, y))).length).toBeGreaterThan(8);
  for (const { at } of list) expect(area.buildings.some((b) => inRing(at, b.outer))).toBe(false);
  for (const { at } of list) expect(area.streets.every((s) => distToLine(at, s.line) > s.width / 2)).toBe(true);
  const roads = area.streets.filter((s) => s.kind !== 'foot');
  for (const { at: [x, z], turn } of list) for (const u of [-0.9, 0.9]) {
    expect(roads.every((s) => distToLine([x + Math.cos(turn) * u, z - Math.sin(turn) * u], s.line) > s.width / 2)).toBe(true);
  }
});

test('a bench on raised paving stands on it, and not in it', () => {
  const floors = benches(area).map(({ at }) => benchFloor(area, at));
  expect(new Set(floors.map((y) => y.toFixed(2)))).toEqual(new Set(['0.05', '0.16']));
});
