import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { createCollider } from '../player/collision.ts';
import { distToLine, inRing } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { COLUMN, EAST, eastOutlines, LOOK, MUSEUM, sideOf, SOCIETE, societeCorner, TOWER } from './eastPlace.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
const of = (id: string) => area.buildings.find((b) => b.id === id)!;

test('every landmark in the east is on the map, and the column stands in the garden of Khartoum Square', () => {
  for (const id of EAST) expect(of(id), id).toBeDefined();
  expect(area.greens.some((g) => inRing(COLUMN, g.outer))).toBe(true);
});

test('the museum looks at its own street, and its columns stay off the road', () => {
  const { at, turn, length } = sideOf(of(MUSEUM), LOOK[MUSEUM]);
  expect(length).toBeGreaterThan(80);
  const street = area.streets.filter((s) => s.name === 'شارع المتحف الرومانى');
  const gap = (d: number) => Math.min(...street.map((s) => distToLine([at[0] + Math.sin(turn) * d, at[1] + Math.cos(turn) * d], s.line)));
  expect(gap(5)).toBeLessThan(gap(0));
  expect(gap(5)).toBeGreaterThan(3.5);
});

test('the round tower stands on the corner of its building, not out in the road', () => {
  const { at } = societeCorner(of(SOCIETE));
  expect(inRing(at, of(SOCIETE).outer)).toBe(true);
  const road = area.streets.find((s) => s.name === 'طريق الحرية')!;
  expect(distToLine(at, road.line)).toBeGreaterThan(TOWER.radius + 3);
});

test('you walk around the column', () => {
  const stopped = createCollider(area, eastOutlines(area)).move([COLUMN[0] + 5, COLUMN[1]], [-5, 0]);
  expect(stopped[0]).toBeGreaterThan(COLUMN[0] + 2.7);
});
