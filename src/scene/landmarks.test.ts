import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { facadesSchema } from '../shared/facades.ts';
import { distToLine, ringArea } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { dress } from './dress.ts';
import { landmarkDetails, landmarkSigns } from './landmarks.ts';

const read = (name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, 'utf8')) as unknown;
const area = areaSchema.parse(read('raml'));
const dressed = dress(area.buildings, facadesSchema.parse(read('facades')).facades);

test('the stepped tower keeps its outline and its full height', () => {
  const real = area.buildings.find((b) => b.id === 'way/1284300574')!;
  const blocks = dressed.filter((d) => d.building.id === real.id).map((d) => d.building);
  expect(blocks).toHaveLength(2);
  expect(blocks.reduce((sum, b) => sum + ringArea(b.outer), 0)).toBeCloseTo(ringArea(real.outer), 3);
  expect(Math.max(...blocks.map((b) => b.height))).toBe(real.height);
});

test('the Cecil has its name over the door, on the side toward the square', () => {
  const [sign, ...rest] = landmarkSigns(area, 5.3);
  expect(rest).toEqual([]);
  const { outer } = area.buildings.find((b) => b.id === 'way/110658142')!;
  expect(distToLine([sign!.at[0], sign!.at[2]], [...outer, outer[0]!])).toBeLessThan(0.2);
  const middle = outer.reduce((sum, p) => sum + p[0] / outer.length, 0);
  expect(sign!.at[0]).toBeGreaterThan(middle);
});

test('only known landmarks get extras, and nothing hangs where people walk', () => {
  const special = dressed.filter(({ building, facade }) => landmarkDetails(building, facade).boxes.length);
  expect(new Set(special.map((d) => d.building.id)).size).toBe(2);
  for (const { building, facade } of special) {
    const ring = [...building.outer, building.outer[0]!];
    const { boxes } = landmarkDetails(building, facade);
    const far = boxes.filter((b) => distToLine([b.at[0], b.at[2]], ring) > 0.6);
    expect(far.filter((b) => b.at[1] - b.size[1] / 2 < 2.4)).toEqual([]);
  }
});
