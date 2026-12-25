import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { inRing } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { promenade, shoreEdges } from './shore.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));

test('the promenade faces up and stays on land', () => {
  const points = promenade(area);
  expect(points.length).toBeGreaterThan(300);
  for (let i = 0; i < points.length; i += 3) {
    const [a, b, c] = [points[i]!, points[i + 1]!, points[i + 2]!];
    expect((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])).toBeLessThanOrEqual(0);
    const middle: [number, number] = [(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3];
    expect(area.sea.some((s) => inRing(middle, s))).toBe(false);
  }
});

test('the shore points toward the water', () => {
  for (const { a, b, toSea } of shoreEdges(area)) {
    const p: [number, number] = [(a[0] + b[0]) / 2 + toSea[0] * 0.1, (a[1] + b[1]) / 2 + toSea[1] * 0.1];
    expect(area.sea.some((s) => inRing(p, s))).toBe(true);
  }
});
