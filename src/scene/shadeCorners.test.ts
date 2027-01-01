import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { inRing, type Pt } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { shadeCorners } from './shadeCorners.ts';
import { HALL } from './terminal.ts';
import { wallsOf } from './walls.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));

test('the shade around the floor of the station has no gap at a corner', () => {
  const hall = area.buildings.find((b) => b.id === HALL)!;
  const walls = wallsOf(hall, []);
  const strips = walls.map(({ a, dir, normal, length }): Pt[] => [[0, 0], [1, 0], [1, 1], [0, 1]].map(([k = 0, out = 0]): Pt =>
    [a[0] + dir[0] * length * k + normal[0] * 1.6 * out, a[1] + dir[1] * length * k + normal[1] * 1.6 * out]));
  const shade = [...strips, ...shadeCorners(walls, 1.6)];
  let outside = 0;
  for (const [x, z] of hall.outer) for (let k = 0; k < 24; k++) {
    const spot: Pt = [x + Math.cos(0.01 + (k * Math.PI) / 12) * 1.2, z + Math.sin(0.01 + (k * Math.PI) / 12) * 1.2];
    if (inRing(spot, hall.outer)) continue;
    outside++;
    expect(shade.some((ring) => inRing(spot, ring)), `at ${spot.map((v) => v.toFixed(2)).join()}`).toBe(true);
  }
  expect(outside).toBeGreaterThan(150);
  // They all look up, like the strips.
  for (const [p, q, r] of shadeCorners(walls, 1.6)) expect((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])).toBeLessThan(0);
});
