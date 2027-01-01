import { BoxGeometry, BufferAttribute } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { expect, test } from 'vitest';
import { withoutFrame } from './pieces.ts';

/** A box that is a field with slats, or part of the frame around it. */
function part(field: boolean, wide: number, x: number) {
  const box = new BoxGeometry(wide, 2, 0.05).translate(x, 1, 0);
  const { count } = box.getAttribute('position');
  return box.setAttribute('slats', new BufferAttribute(new Float32Array(count).fill(field ? 1 : 0), 1))
    .setAttribute('color', new BufferAttribute(new Uint8Array(count * 4).fill(field ? 204 : 255), 4, true));
}

test('far shutters keep only their fields, in a color between field and frame', () => {
  const simple = mergeGeometries([part(true, 0.6, 0), part(false, 0.07, -0.3), part(false, 0.07, 0.3)]);
  const far = withoutFrame(simple);
  expect(simple.index!.count).toBe(108);
  expect(far.index!.count).toBe(36);
  expect(Object.keys(far.attributes).toSorted()).toEqual(Object.keys(simple.attributes).toSorted());
  // three.js refuses versions whose numbers are of another kind.
  for (const [name, { array, itemSize, normalized }] of Object.entries(far.attributes)) {
    const from = simple.getAttribute(name);
    expect([array.constructor, itemSize, normalized]).toEqual([from.array.constructor, from.itemSize, from.normalized]);
  }
  far.computeBoundingBox();
  expect(far.boundingBox!.min.x).toBeCloseTo(-0.3);
  expect(far.boundingBox!.max.x).toBeCloseTo(0.3);
  expect(far.getAttribute('color').getX(0)).toBeGreaterThan(0.8);
  expect(far.getAttribute('color').getX(0)).toBeLessThan(1);
});
