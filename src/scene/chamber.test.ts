import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { CHAMBER, chamberColumn, chamberColumns } from './chamber.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));

test('the Chamber of Commerce has two columns in front of its wall, and off the road', () => {
  const columns = chamberColumns(area);
  const { outer, height } = area.buildings.find((b) => b.id === CHAMBER)!;
  expect(columns).toHaveLength(2);
  for (const { at, tall } of columns) {
    expect(inRing(at, outer)).toBe(false);
    expect(distToLine(at, [...outer, outer[0]!])).toBeCloseTo(0.2);
    expect(tall).toBeLessThan(height);
    expect(area.streets.filter((s) => s.kind !== 'foot').some((s) => distToLine(at, s.line) < s.width / 2)).toBe(false);
  }
});

test('a column stands on the ground, is as tall as asked, and is light enough', () => {
  const shapes = chamberColumn(12.8);
  let triangles = 0;
  let [low, high, wide] = [Infinity, -Infinity, 0];
  for (const shape of shapes) {
    const at = shape.getAttribute('position');
    triangles += at.count / 3;
    for (let i = 0; i < at.count; i++) {
      low = Math.min(low, at.getY(i));
      high = Math.max(high, at.getY(i));
      wide = Math.max(wide, Math.abs(at.getX(i)), Math.abs(at.getZ(i)));
    }
  }
  expect(low).toBeCloseTo(0);
  expect(high).toBeCloseTo(12.8);
  expect(wide).toBeLessThan(1.1);
  // Two columns, each drawn a second time for its shadow: the task allows 5,000.
  expect(triangles * 4).toBeLessThan(5000);
});
