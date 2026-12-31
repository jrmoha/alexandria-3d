import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { facadesSchema } from '../../shared/facades.ts';
import { distToLine, inRing, type Pt } from '../../shared/geometry.ts';
import { areaSchema } from '../../shared/schema.ts';
import { dress } from '../dress.ts';
import { rounded } from '../walls.ts';
import { buildFront } from './front.ts';
import { balconySpans } from './layout.ts';

const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const { buildings } = areaSchema.parse(read('public/data/raml.json'));
const dressed = dress(buildings, facadesSchema.parse(read('public/data/facades.json')).facades);
const others = (id: string) => buildings.filter((o) => o.id !== id);
const fronts = dressed.map((d) => ({ ...d, ...buildFront(d.building, d.facade, others(d.building.id)) }));

test('fronts are the same every time and stay within budget', () => {
  const { building, facade, boxes, parts, shades, pieces, marks, cables, plates } = fronts[3]!;
  expect(buildFront(building, facade, others(building.id))).toEqual({ boxes, parts, shades, pieces, marks, cables, plates });
  expect(fronts.reduce((n, f) => n + f.boxes.length, 0)).toBeLessThan(75_000);
  const count = fronts.reduce((n, f) => n + f.parts.length, 0);
  expect(count).toBeGreaterThan(20_000);
  expect(count).toBeLessThan(290_000);
});

test('parts stay on their own wall and out of other buildings', () => {
  for (const { building, parts } of fronts) {
    const ring = [...building.outer, building.outer[0]!];
    const near = others(building.id).filter((o) => distToLine(building.outer[0]!, o.outer) < 90);
    const bad = parts.filter(({ at: [x, , z] }) => distToLine([x, z], ring) > 1.6 || near.some((o) => inRing([x, z] as Pt, o.outer)));
    expect(bad.map((p) => `${building.id} ${p.kind}`)).toEqual([]);
  }
});

test('nothing sticks out where people walk', () => {
  for (const { building, facade, boxes, parts } of fronts) {
    if (building.height < 6) continue;
    const low = [...boxes.filter((b) => b.size[2] > 0.4 && b.at[1] - b.size[1] / 2 < 2.6), ...parts.filter((p) => p.kind === 'bracket' && p.at[1] < 3)];
    expect(low.map(() => `${building.id} ${facade.source}`)).toEqual([]);
  }
});

test('balconies cover the bays they should', () => {
  expect(balconySpans('every', 3, 10)).toEqual([[0, 1], [1, 1], [2, 1]]);
  expect(balconySpans('center', 5, 17)).toEqual([[1, 3]]);
  expect(balconySpans('ends', 6, 20)).toEqual([]);
  expect(balconySpans('none', 6, 20)).toEqual([]);
});

test('rounded corners stay inside the real outline', () => {
  const square = { ...buildings[0]!, outer: [[0, 0], [20, 0], [20, 20], [0, 20]] as Pt[] };
  const { outer } = rounded(square, 3);
  expect(outer).toHaveLength(16);
  for (const [x, z] of outer) {
    expect(Math.min(x, z)).toBeGreaterThan(-1e-6);
    expect(Math.max(x, z)).toBeLessThan(20 + 1e-6);
    expect(Math.hypot(x, z)).toBeGreaterThan(1);
  }
});
