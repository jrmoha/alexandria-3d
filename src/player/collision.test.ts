import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing, type Pt } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { BODY_RADIUS, createCollider } from './collision.ts';
import { RUN, WALK } from './motion.ts';

const box: Pt[] = [[10, -20], [12, -20], [12, 20], [10, 20]];
const bounds = { minX: -50, maxX: 50, minZ: -50, maxZ: 50 };
const building = { id: 'b', outer: box, holes: [], height: 10, heightSource: 'tag' as const, color: 0 };
const simple = createCollider({ buildings: [building], sea: [], bounds });
const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
const real = createCollider(area);

test.each([['walking at 60 fps', WALK, 60], ['running at 60 fps', RUN, 60], ['running at 10 fps', RUN, 10], ['running at 2 fps', RUN, 2]])(
  'a wall stops you: %s', (_, speed, fps) => {
    let at: Pt = [0, 0];
    for (let i = 0; i < 5 * fps; i++) at = simple.move(at, [speed / fps, 0]);
    expect(at[0]).toBeCloseTo(10 - BODY_RADIUS, 2);
  },
);

test('you slide along a wall', () => {
  let at: Pt = [9, 0];
  for (let i = 0; i < 60; i++) at = simple.move(at, [0.05, 0.05]);
  expect(at[0]).toBeCloseTo(10 - BODY_RADIUS, 2);
  expect(at[1]).toBeCloseTo(3, 1);
});

test('the area edge stops you', () => {
  expect(simple.move([0, 0], [-500, 0])[0]).toBeCloseTo(-50 + BODY_RADIUS);
});

test('the start point is clear', () => {
  expect(real.isFree(area.spawn.at)).toBe(true);
});

test('random runs at 10 fps never enter a building or the sea', () => {
  const solids = [...area.buildings.map((b) => b.outer), ...area.sea];
  let seed = 7;
  const random = () => (seed = (seed * 16_807) % 2_147_483_647) / 2_147_483_647;
  let travelled = 0;
  for (let run = 0; run < 40; run++) {
    let at: Pt = area.spawn.at;
    let angle = random() * Math.PI * 2;
    for (let i = 0; i < 600; i++) {
      if (random() < 0.05) angle = random() * Math.PI * 2;
      const next = real.move(at, [Math.cos(angle) * RUN * 0.1, Math.sin(angle) * RUN * 0.1]);
      travelled += Math.hypot(next[0] - at[0], next[1] - at[1]);
      at = next;
      if (i % 10 === 0 && solids.some((r) => inRing(at, r))) throw new Error(`Inside a solid at ${at.join(', ')}`);
    }
  }
  expect(travelled).toBeGreaterThan(5000);
});

test('you can walk from the square to the shore', () => {
  const CELL = 1;
  const key = (p: Pt) => p.join();
  const shore = area.sea.map((r) => [...r, r[0]!]);
  const seen = new Set([key([0, 0])]);
  const queue: Pt[] = [[0, 0]];
  const [sx, sz] = area.spawn.at;
  let reached = false;
  for (let next = queue.shift(); next && !reached; next = queue.shift()) {
    const at: Pt = [sx + next[0] * CELL, sz + next[1] * CELL];
    reached = shore.some((s) => distToLine(at, s) < 2);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const cell: Pt = [next[0] + dx, next[1] + dz];
      const to: Pt = [sx + cell[0] * CELL, sz + cell[1] * CELL];
      const arrived = real.move(at, [dx * CELL, dz * CELL]);
      if (seen.has(key(cell)) || Math.hypot(arrived[0] - to[0], arrived[1] - to[1]) > 0.01) continue;
      seen.add(key(cell));
      queue.push(cell);
    }
  }
  expect(reached).toBe(true);
});
