import { readdirSync, readFileSync } from 'node:fs';
import { BoxGeometry, BufferAttribute, type BufferGeometry, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { expect, test } from 'vitest';
import { shapesIn, withoutFrame } from './pieces.ts';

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

const files = readdirSync('public/kit').filter((file) => /balcony|cornice|head/.test(file));
const loaded = await Promise.all(files.map(async (file) => {
  const data = readFileSync(`public/kit/${file}`);
  return new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer, '');
}));
const shapes = shapesIn(loaded.map(({ scene }) => scene));
const KINDS = ['iron-balcony/long', 'iron-balcony/short', 'iron-balcony/single', 'stone-balcony/curved', 'stone-balcony/straight'] as const;
const LEDGES = ['arch-head/plain', 'cornice/blocks', 'cornice/plain', 'flat-head/plain', 'triangle-head/plain'] as const;

test('every balcony, roof edge and window head in the files has a far version', () => {
  expect([...shapes.keys()].filter((name) => name.endsWith('/far')).toSorted()).toEqual([...KINDS, ...LEDGES].toSorted().map((kind) => `${kind}/far`));
});

/** The same size, the same kinds of numbers, and no side inside out. */
function sameOutside(simple: BufferGeometry, far: BufferGeometry) {
  // What is drawn, because corners that nothing uses stay in the list.
  const drawn = (shape: BufferGeometry) => Array.from(shape.index!.array, (i) => new Vector3().fromBufferAttribute(shape.getAttribute('position'), i));
  const ends = (points: readonly Vector3[]) => (['x', 'y', 'z'] as const).flatMap((k) => [Math.min(...points.map((p) => p[k])), Math.max(...points.map((p) => p[k]))]);
  const [real, rough] = [ends(drawn(simple)), ends(drawn(far))];
  for (const [i, end] of rough.entries()) expect(Math.abs(end - real[i]!)).toBeLessThan(0.02);
  for (const [name, { array, itemSize, normalized }] of Object.entries(far.attributes)) {
    const from = simple.getAttribute(name);
    expect([array.constructor, itemSize, normalized]).toEqual([from.array.constructor, from.itemSize, from.normalized]);
  }
  // No side is inside out: the normals of its corners look the same way.
  const normal = far.getAttribute('normal');
  const points = drawn(far);
  for (let i = 0; i < points.length; i += 3) {
    const [a, b, c] = [points[i]!, points[i + 1]!, points[i + 2]!];
    const out = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const told = [0, 1, 2].reduce((sum, k) => sum.add(new Vector3().fromBufferAttribute(normal, far.index!.getX(i + k))), new Vector3());
    expect(out.dot(told)).toBeGreaterThan(0);
  }
}

test.each(KINDS)('from far away %s is much lighter and stays inside the real one', (kind) => {
  const [simple, far] = [shapes.get(`${kind}/simple`)!, shapes.get(`${kind}/far`)!];
  expect(far.index!.count).toBeLessThan(simple.index!.count * 0.5);
  sameOutside(simple, far);
});

test.each(LEDGES)('from far away %s is lighter and as large as the real one', (kind) => {
  const [simple, far] = [shapes.get(`${kind}/simple`)!, shapes.get(`${kind}/far`)!];
  expect(far.index!.count).toBeLessThan(simple.index!.count * (kind === 'cornice/blocks' ? 0.35 : 0.95));
  sameOutside(simple, far);
});
