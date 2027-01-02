import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing, type Pt } from '../shared/geometry.ts';
import { facadesSchema } from '../shared/facades.ts';
import { areaSchema } from '../shared/schema.ts';
import { amirModel } from './amir.ts';
import { AMIR, AMIR_PLACE, amirBuilding, amirFront, amirOutlines, amirSigns, amirSpace } from './amirPlace.ts';
import { arrange } from './arrange.ts';
import { dress } from './dress.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
const building = area.buildings.find((b) => b.id === AMIR)!;
const { spot } = amirFront(building);
const onRoad = (p: Pt) => area.streets.some((s) => distToLine(p, s.line) < s.width / 2);

test('Amir Cinema stands where OSM has it, with its front on Al Horeya Road', () => {
  expect(inRing(area.places.find((p) => p.id === AMIR_PLACE)!.at, building.outer)).toBe(true);
  const road = area.streets.filter((s) => s.name === 'طريق الحرية');
  expect(Math.min(...road.map((s) => distToLine(spot(0, 0), s.line)))).toBeLessThan(8);
  for (const p of amirBuilding(building).outer) expect(inRing(p, building.outer) || distToLine(p, [...building.outer, building.outer[0]!]) < 0.01).toBe(true);
});

test('no part of the front is over the road or in another building, and it has few triangles', () => {
  let triangles = 0;
  for (const g of amirModel()) {
    const at = g.getAttribute('position');
    triangles += at.count / 3;
    for (let i = 0; i < at.count; i++) {
      const p = spot(at.getX(i), at.getZ(i));
      expect(onRoad(p)).toBe(false);
      expect(area.buildings.some((b) => b.id !== AMIR && inRing(p, b.outer))).toBe(false);
    }
  }
  expect(triangles).toBeLessThan(8000);
});

test('it has both names, and you can walk in under the canopy', () => {
  expect(amirSigns(area.buildings).map((s) => s.name)).toEqual(['سينما أمير', 'Amir Cinema']);
  const solid = [amirBuilding(building).outer, ...amirOutlines(area)];
  expect(solid.some((ring) => inRing(spot(0, -1.5), ring))).toBe(false);
  expect(solid.some((ring) => inRing(spot(-9, -1.5), ring))).toBe(true);
});

test('no shop of a neighbor opens into the space under the canopy', () => {
  const facades = facadesSchema.parse(JSON.parse(readFileSync('public/data/facades.json', 'utf8'))).facades;
  const [space] = amirSpace(dress(area.buildings, facades));
  expect(inRing(spot(0, -1.5), space!)).toBe(true);
  for (const s of arrange(area, facades).fronts.shops) {
    expect(inRing([s.at[0] + Math.sin(s.turn) * 0.6, s.at[2] + Math.cos(s.turn) * 0.6], space!)).toBe(false);
  }
});
