import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { createCollider } from '../player/collision.ts';
import { areaSchema } from '../shared/schema.ts';
import { statueAt, statueOutline } from './statuePlace.ts';

test('the statue stands where OSM has it, and you walk around it', () => {
  const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
  const [x, z] = statueAt(area)!;
  const collider = createCollider(area, statueOutline(area));
  expect(collider.isFree(area.spawn.at)).toBe(true);
  const stopped = collider.move([x, z - 8], [0, 8]);
  expect(z - stopped[1]).toBeGreaterThan(2.5);
});
