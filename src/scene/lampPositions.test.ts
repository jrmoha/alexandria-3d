import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { lampPositions } from './lampPositions.ts';

test('lamps stand beside streets, clear of everything', () => {
  const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
  const lamps = lampPositions(area);
  expect(lamps.length).toBeGreaterThan(80);
  for (const p of lamps) {
    expect([...area.sea, ...area.buildings.map((b) => b.outer)].some((r) => inRing(p, r))).toBe(false);
    const edge = Math.min(...area.streets.map((s) => distToLine(p, s.line) - s.width / 2));
    expect(edge).toBeGreaterThan(0.15);
    expect(edge).toBeLessThan(0.7);
  }
});
