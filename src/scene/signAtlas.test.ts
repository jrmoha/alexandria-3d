import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { areaSchema } from '../shared/schema.ts';
import { estimateWidth } from './labels.ts';
import { ATLAS_WIDTH, LINE, packNames } from './signAtlas.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));

test('every name on the map gets its own spot in one picture that any graphics card can hold', () => {
  const names = [...area.places, ...area.streets].flatMap((p) => p.name ?? []);
  const { spots, height } = packNames(new Map(names.map((n) => [n, estimateWidth(n, 1)])));
  expect(spots.size).toBe(new Set(names).size);
  expect(height).toBeLessThanOrEqual(4096);
  const list = [...spots.values()];
  for (const [i, a] of list.entries()) {
    expect(a.x + a.width).toBeLessThanOrEqual(ATLAS_WIDTH);
    expect(a.y + LINE).toBeLessThanOrEqual(height);
    const next = list[i + 1];
    if (next?.y === a.y) expect(next.x).toBeGreaterThanOrEqual(a.x + a.width);
  }
});
