import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { lampPositions } from './lampPositions.ts';
import { shopSigns } from './labels.ts';
import { hasOwnShape, worshipFronts, worshipOutlines, worshipSigns } from './worshipPlace.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));

test('both buildings are found and keep one name board each', () => {
  expect(worshipFronts(area)).toHaveLength(2);
  expect(worshipSigns(area).map((s) => s.name)).toEqual(['كنيس إلياهو هانبي', 'الكاتدرائية المرقسية']);
  expect(shopSigns(area).some((s) => hasOwnShape(s.id))).toBe(false);
});

test('the steps are clear of roads, trees, lamps and other buildings', () => {
  const lamps = lampPositions(area);
  for (const ring of worshipOutlines(area)) {
    for (const p of ring) {
      expect(area.streets.filter((s) => s.kind !== 'foot' && distToLine(p, s.line) < s.width / 2).map((s) => s.id)).toEqual([]);
      expect(area.buildings.some((b) => !hasOwnShape(b.id) && inRing(p, b.outer))).toBe(false);
    }
    expect([...area.trees, ...lamps].filter((t) => inRing(t, ring))).toEqual([]);
  }
});
