import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { facadesSchema } from '../shared/facades.ts';
import { arrange } from './arrange.ts';
import { namesBehind } from './labels.ts';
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

test('lamps, ad boards and kiosks keep clear of shop names', () => {
  const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
  const { signs, objects } = arrange(area, facadesSchema.parse(JSON.parse(readFileSync('public/data/facades.json', 'utf8'))).facades);
  const hides = namesBehind(signs.filter((s) => !objects.stops.includes(s)));
  expect([...objects.ads, ...objects.kiosks].filter((o) => hides(o.at, 0.5))).toEqual([]);
  // A few names are so long, or so close to a corner, that there is no better spot nearby.
  const lamps = lampPositions(area);
  expect(lamps.filter((p) => hides(p, 0.1)).length).toBeLessThan(6);
  expect(lamps.length).toBeGreaterThan(680);
});
