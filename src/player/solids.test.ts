import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { facadesSchema } from '../shared/facades.ts';
import { inRing } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { chamberColumns } from '../scene/chamber.ts';
import { RIO, rioFront, SHOP } from '../scene/rioPlace.ts';
import { createCollider } from './collision.ts';
import { solidsOf } from './solids.ts';

const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const area = areaSchema.parse(read('public/data/raml.json'));
const { buildings, solids } = solidsOf(area, facadesSchema.parse(read('public/data/facades.json')).facades);

const { move } = createCollider({ ...area, buildings }, solids);

test('you cannot walk through the columns of the Chamber of Commerce', () => {
  const columns = chamberColumns(area);
  expect(columns).toHaveLength(2);
  for (const { at, turn } of columns) {
    expect(solids.filter((ring) => inRing(at, ring))).toHaveLength(1);
    // From 4 m in front of it, straight toward the wall.
    const out = [Math.sin(turn), Math.cos(turn)] as const;
    const end = move([at[0] + out[0] * 4, at[1] + out[1] * 4], [-out[0] * 3.9, -out[1] * 3.9]);
    expect((end[0] - at[0]) * out[0] + (end[1] - at[1]) * out[1]).toBeGreaterThan(0.8);
  }
});

test('you stop in front of the grey shop beside Cinema Rio, and not inside its wall', () => {
  const { at, turn, radius, angle } = rioFront(area.buildings.find((b) => b.id === RIO)!);
  const world = (x: number, z: number) => [at[0] + Math.cos(turn) * x + Math.sin(turn) * z, at[1] - Math.sin(turn) * x + Math.cos(turn) * z] as const;
  const [half, end] = [Math.sin(angle) * radius, (Math.cos(angle) - 1) * radius];
  for (const back of [0.5, 2, 4, SHOP.side - 0.5]) {
    const [from, wall] = [world(half + 2.5, end - back), world(half, end - back)];
    const stop = move([from[0], from[1]], [wall[0] - from[0], wall[1] - from[1]]);
    // The near plane of the camera is 0.1 m ahead of it.
    expect(Math.hypot(stop[0] - wall[0], stop[1] - wall[1]), `${back} m back`).toBeGreaterThan(SHOP.out + 0.15);
  }
});
