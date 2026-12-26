import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { inRing, insideAny, type Pt } from './geometry.ts';
import { areaSchema } from './schema.ts';

test('insideAny looks at nearby shapes only, and agrees with checking all of them', () => {
  const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
  const rings = area.buildings.map((b) => b.outer);
  const inside = insideAny(rings);
  let hits = 0;
  for (let x = area.bounds.minX - 5; x < area.bounds.maxX; x += 17.3) {
    for (let z = area.bounds.minZ - 5; z < area.bounds.maxZ; z += 17.3) {
      const p: Pt = [x, z];
      const slow = rings.some((r) => inRing(p, r));
      expect(inside(p)).toBe(slow);
      if (slow) hits++;
    }
  }
  expect(hits).toBeGreaterThan(200);
});
