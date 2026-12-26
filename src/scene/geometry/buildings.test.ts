import { readFileSync } from 'node:fs';
import { type BufferGeometry, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { inRing, type Pt } from '../../shared/geometry.ts';
import { facadeOf } from '../../shared/facades.ts';
import { type Area, areaSchema } from '../../shared/schema.ts';
import { buildingTiles } from './buildings.ts';

type Building = Area['buildings'][number];
const dressed = (building: Building) => ({ building, facade: facadeOf(building, {}) });
const outer: Pt[] = [[0, 0], [20, 0], [20, 20], [0, 20]];
const hole: Pt[] = [[5, 5], [15, 5], [15, 15], [5, 15]];
const make = (o: Pt[], h: Pt[]): Building => ({
  id: 'way/1', outer: o, holes: [h], height: 16, heightSource: 'levels', color: 0xe0c79a,
});

type Face = { center: Vector3; facing: Vector3; stored: Vector3; area: number };
function faces(geometry: BufferGeometry): Face[] {
  const p = geometry.getAttribute('position');
  const n = geometry.getAttribute('normal');
  return Array.from({ length: p.count / 3 }, (_, i) => {
    const [a, b, c] = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(p, i * 3 + k)) as [Vector3, Vector3, Vector3];
    const cross = b.clone().sub(a).cross(c.clone().sub(a));
    return {
      center: a.clone().add(b).add(c).divideScalar(3),
      area: cross.length() / 2,
      facing: cross.normalize(),
      stored: new Vector3().fromBufferAttribute(n, i * 3),
    };
  });
}
const solid = (b: Building, [x, z]: Pt) => inRing([x, z], b.outer) && !b.holes.some((h) => inRing([x, z], h));

/** Walls must have open air in front and building behind. */
function insideOut(b: Building): number {
  return faces(buildingTiles([dressed(b)])[0]!).filter(({ center, facing, stored }) => {
    if (facing.dot(stored) < 0.99) return true;
    if (facing.y > 0.9) return false;
    const at = (d: number): Pt => [center.x + facing.x * d, center.z + facing.z * d];
    return solid(b, at(0.02)) || !solid(b, at(-0.02));
  }).length;
}

test.each([
  ['normal', make(outer, hole)],
  ['reversed outer', make(outer.toReversed(), hole)],
  ['reversed hole', make(outer, hole.toReversed())],
])('no inside-out walls: %s', (_, b) => {
  expect(insideOut(b)).toBe(0);
});

test('holes stay open in the roof and get their own walls', () => {
  const all = faces(buildingTiles([dressed(make(outer, hole))])[0]!);
  const sum = (roof: boolean) => all.filter((f) => f.facing.y > 0.9 === roof).reduce((s, f) => s + f.area, 0);
  expect(sum(true)).toBeCloseTo(300);
  expect(sum(false)).toBeCloseTo((80 + 40) * 16);
});

test('every real wall faces out, in few draw calls', () => {
  const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
  expect(area.buildings.filter((b) => insideOut(b) > 0).map((b) => b.id)).toEqual([]);
  expect(buildingTiles(area.buildings.map(dressed)).length).toBeLessThan(40);
});
