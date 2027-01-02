import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { facadesSchema } from '../shared/facades.ts';
import { distToLine, inRing, type Pt } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { arrange } from './arrange.ts';
import { strandModel } from './strand.ts';
import { BASKIN_ROBBINS, EZABY, SANTOS_PLACE, STRAND, strandBuilding, strandFrame } from './strandPlace.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
const { signs, fronts, dressed } = arrange(area, facadesSchema.parse(JSON.parse(readFileSync('public/data/facades.json', 'utf8'))).facades);
const building = area.buildings.find((b) => b.id === STRAND)!;
const { long, deep, spot } = strandFrame(building);
/** How far a spot is along Al Iskandar Al Akbar Street, away from the junction. */
const away = ([x, z]: Pt) => (x - building.outer[0]![0]) * ((spot(1, 0)[0] - spot(0, 0)[0])) + (z - building.outer[0]![1]) * (spot(1, 0)[1] - spot(0, 0)[1]);

test('the plot is a rectangle with its corner at the junction', () => {
  const back = spot(long, deep);
  expect(Math.hypot(back[0] - building.outer[2]![0], back[1] - building.outer[2]![1])).toBeLessThan(0.1);
  for (const [x, z] of [[long / 2, -5], [-5, deep / 2]] as const) expect(Math.min(...area.streets.map((s) => distToLine(spot(x, z), s.line) - s.width / 2))).toBeLessThan(0);
});

test('the shops stand in the order of street photo 3, each once', () => {
  const at = (id: string) => signs.filter((s) => s.id === id).map((s) => away([s.at[0], s.at[2]]));
  const row = ['sign/strand', EZABY.id, BASKIN_ROBBINS, 'node/6591779089', 'ovt/b8d2c5a2-f742-4c5e-8f7a-591446be465a', 'ovt/50a76657-4ae5-405e-81bf-e196497db388', 'node/9663860002'].map(at);
  for (const found of row) expect(found).toHaveLength(1);
  expect(row.flat()).toEqual(row.flat().toSorted((a, b) => a - b));
  expect(signs.filter((s) => s.id === SANTOS_PLACE)).toEqual([]);
  expect(signs.filter((s) => /santos/i.test(s.name))).toHaveLength(1);
});

test('behind the columns are only the pharmacy and Baskin Robbins', () => {
  const inside = fronts.shops.filter((s) => inRing([s.at[0] + Math.sin(s.turn) * 0.6, s.at[2] + Math.cos(s.turn) * 0.6], building.outer));
  expect(inside.map((s) => s.kind)).toHaveLength(2);
  expect(dressed.filter((d) => d.building.id === STRAND)).toHaveLength(1);
});

test('you can walk up to the round corner, and not through it', () => {
  const { outer } = strandBuilding(building);
  expect(inRing(spot(0.8, 0.8), outer)).toBe(false);
  for (const [x, z] of [[2.5, 2.5], [long - 1, 0.5], [0.5, deep - 1], [long - 1, deep - 1]] as const) expect(inRing(spot(x, z), outer)).toBe(true);
});

test('no part of the front is over the road or in another building, and it has few triangles', () => {
  let triangles = 0;
  for (const g of strandModel(area.buildings)) {
    const at = g.getAttribute('position');
    triangles += at.count / 3;
    for (let i = 0; i < at.count; i++) {
      const p: Pt = [at.getX(i), at.getZ(i)];
      expect(area.streets.some((s) => distToLine(p, s.line) < s.width / 2)).toBe(false);
      expect(area.buildings.some((b) => b.id !== STRAND && inRing(p, b.outer))).toBe(false);
    }
  }
  expect(triangles).toBeLessThan(6500);
});
