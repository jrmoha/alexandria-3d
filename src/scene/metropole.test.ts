import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { facadesSchema } from '../shared/facades.ts';
import { distToLine, inRing } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { arrange } from './arrange.ts';
import { bayCount } from './kit/layout.ts';
import { plates } from './labels.ts';
import { metropoleModel } from './metropole.ts';
import { ARCHES, ENTRANCE, METROPOLE, METROPOLE_CORNER, metropoleWalls } from './metropolePlace.ts';
import { rounded } from './walls.ts';

const read = (name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, 'utf8')) as unknown;
const area = areaSchema.parse(read('raml'));
const { facades } = facadesSchema.parse(read('facades'));
const { signs, fronts } = arrange(area, facades);
const { saad, safia, corner, round } = metropoleWalls(area.buildings)!;

test('the corner is as round as in the data, and each side is on its street', () => {
  expect(facades[METROPOLE]?.corner).toBe(METROPOLE_CORNER);
  expect(round.length).toBe(3);
  const near = (name: string, w: typeof saad) => Math.min(...area.streets.filter((s) => s.name === name).map((s) =>
    distToLine([w.a[0] + (w.dir[0] * w.length) / 2, w.a[1] + (w.dir[1] * w.length) / 2], s.line)));
  expect(near('شارع سعد زغلول', saad)).toBeLessThan(15);
  expect(near('شارع صفيه زغلول', safia)).toBeLessThan(15);
});

test('no made-up shop is left on the two sides and the corner', () => {
  for (const wall of [saad, safia, ...round]) {
    const own = fronts.shops.filter((s) => Math.abs(s.turn - wall.turn) < 0.01 && Math.hypot(s.at[0] - wall.a[0], s.at[2] - wall.a[1]) < wall.length + 1
      && Math.abs((s.at[0] - wall.a[0]) * wall.normal[0] + (s.at[2] - wall.a[1]) * wall.normal[1]) < 0.2);
    expect(new Set(own.map((s) => s.kind))).toEqual(new Set(wall === saad || wall === safia ? ['cafe'] : []));
    expect(own.length).toBe(wall === saad ? 3 : wall === safia ? 4 : 0);
  }
  const each = saad.length / bayCount(saad.length);
  expect((Math.max(...ARCHES) + 0.9) * each + ENTRANCE).toBeLessThan(saad.length);
});

test('the long side has four plates, and the corner has the Arabic name', () => {
  expect(plates(signs).filter((s) => s.id.startsWith('sign/trianon#')).length).toBe(4);
  const name = signs.find((s) => s.id === 'sign/trianon-corner')!;
  expect(name.name).toBe('تريانون');
  expect(name.turn).toBeCloseTo(corner.turn);
});

test('the canopy, windows and entrance stay off the road and out of the wall, with few triangles', () => {
  const inside = rounded(area.buildings.find((b) => b.id === METROPOLE)!, METROPOLE_CORNER).outer;
  let triangles = 0;
  for (const g of metropoleModel(area.buildings)) {
    const at = g.getAttribute('position');
    triangles += at.count / 3;
    for (let i = 0; i < at.count; i++) {
      const [x, z] = [at.getX(i), at.getZ(i)];
      expect(area.streets.some((s) => distToLine([x, z], s.line) < s.width / 2)).toBe(false);
      if (inRing([x, z], inside)) expect(distToLine([x, z], [...inside, inside[0]!])).toBeLessThan(0.8);
    }
  }
  expect(triangles).toBeLessThan(6000);
});
