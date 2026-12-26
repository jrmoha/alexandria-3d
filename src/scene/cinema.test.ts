import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { createCollider } from '../player/collision.ts';
import { distToLine, inRing, type Pt } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { CANOPY, darwishAt, darwishOutline, FRONT, METRO, metroCorner } from './cinemaPlace.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));

test('Metro Cinema has its front on Safeya Zaghloul Street, starting at the corner', () => {
  const { corner, front, side } = metroCorner(area.buildings.find((b) => b.id === METRO)!);
  expect(front.length).toBeGreaterThan(FRONT);
  expect(side.length).toBeGreaterThan(8);
  const middle: Pt = [corner[0] - (front.dir[0] * FRONT) / 2, corner[1] - (front.dir[1] * FRONT) / 2];
  const street = area.streets.filter((s) => s.name === 'شارع صفيه زغلول');
  expect(Math.min(...street.map((s) => distToLine(middle, s.line)))).toBeLessThan(12);
  // The canopy hangs over people's heads.
  expect(CANOPY.low).toBeGreaterThan(2.4);
});

test('the statue of Sayed Darwish stands in the open, and you walk around it', () => {
  const [x, z] = darwishAt(area)!;
  expect(area.buildings.some((b) => inRing([x, z], b.outer))).toBe(false);
  const stopped = createCollider(area, darwishOutline(area)).move([x + 4, z], [-4, 0]);
  expect(stopped[0] - x).toBeGreaterThan(1.4);
});
