import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, ringArea } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { FEITER, feiterBlocks, feiterFront, feiterSigns, LOW } from './feiterPlace.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
const building = area.buildings.find((b) => b.id === FEITER)!;

test('the low shop row and the brick wing keep the real outline', () => {
  const { low, tall } = feiterBlocks(building)!;
  expect(ringArea(low.outer) + ringArea(tall.outer)).toBeCloseTo(ringArea(building.outer), 3);
  // The low row stands on the west half of the street wall.
  const { a, dir, length } = feiterFront(building);
  const wall: [number, number][] = [a, [a[0] + dir[0] * length, a[1] + dir[1] * length]];
  expect(low.outer.filter((p) => distToLine(p, wall) < 0.05)).toHaveLength(2);
  expect([low.height, tall.height]).toEqual([LOW.high, building.height]);
});

test('the front is on Salah Moustafa Street, with the name over both halves', () => {
  const { a, dir, length } = feiterFront(building);
  const middle: [number, number] = [a[0] + (dir[0] * length) / 2, a[1] + (dir[1] * length) / 2];
  const near = (name: string) => Math.min(...area.streets.filter((s) => s.name === name).map((s) => distToLine(middle, s.line)));
  expect(near('شارع الشهيد صلاح مصطفى')).toBeLessThan(12);
  const [row, wing] = feiterSigns(area.buildings);
  // The low row is on the left when you look at the building from the street.
  expect(row!.at[0]).toBeLessThan(wing!.at[0]);
});
