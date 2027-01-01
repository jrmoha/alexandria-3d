import { readdirSync, readFileSync } from 'node:fs';
import { BoxGeometry, BufferAttribute, type BufferGeometry, DirectionalLight, Frustum, Matrix4, type Mesh, type Object3D, PerspectiveCamera, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { expect, test } from 'vitest';
import { FAR, inParts, runsOf } from './inParts.ts';
import { inGroups, rangesOf, shapesIn, withoutFrame } from './pieces.ts';
import type { Piece } from './street.ts';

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

test('the parts hold every piece once, are about as large, and lie apart', () => {
  const pieces = Array.from({ length: 1000 }, (_, i) => ({ at: [(i * 37) % 400, i % 20, (i * 91) % 150] as [number, number, number] }));
  const groups = inGroups(pieces, 8);
  expect(groups).toHaveLength(8);
  expect(new Set(groups.flat()).size).toBe(1000);
  expect(groups.flat()).toHaveLength(1000);
  for (const group of groups) {
    expect(Math.abs(group.length - 125)).toBeLessThanOrEqual(1);
    // All of them together are 400 m wide.
    const along = group.map(({ at }) => at[0]);
    expect(Math.max(...along) - Math.min(...along)).toBeLessThan(110);
  }
  expect(inGroups([], 8)).toEqual([]);
});

/** Twelve groups of ten corners each, or four when they are drawn far. */
const TWELVE = (from: number, to: number, far: boolean) => (to - from) * (far ? 4 : 10);
const flags = (text: string) => [...text].map((c) => c === '1');

test('groups in view are joined where that adds the least', () => {
  const near = flags('000000000000');
  expect(runsOf(flags('110011000011'), near, 3, TWELVE)).toEqual([{ from: 0, to: 2, far: false }, { from: 4, to: 6, far: false }, { from: 10, to: 12, far: false }]);
  // The smaller gap is closed first.
  expect(runsOf(flags('110011000011'), near, 2, TWELVE)).toEqual([{ from: 0, to: 6, far: false }, { from: 10, to: 12, far: false }]);
  expect(runsOf(near, near, 2, TWELVE)).toEqual([]);
  // Far ones get a run of their own, and are drawn near when there is none left.
  const far = flags('000000000011');
  expect(runsOf(flags('000000001111'), far, 2, TWELVE)).toEqual([{ from: 8, to: 10, far: false }, { from: 10, to: 12, far: true }]);
  expect(runsOf(flags('000000001111'), far, 1, TWELVE)).toEqual([{ from: 8, to: 12, far: false }]);
});

test('without multi-draw all pieces in view are drawn once, and never far when they are near', () => {
  const kinds = [...KINDS, ...LEDGES];
  const pieces = Array.from({ length: 1024 }, (_, i): Piece => ({ kind: kinds[i % kinds.length]!, at: [(i * 37) % 700, 4 + (i % 12), (i * 91) % 300], scale: [1, 1, 1], turn: i, color: 0xffffff }));
  const { shown, shadow, choose, aim } = inParts(pieces, shapes);
  const inOrder = inGroups(pieces, 256).flat();
  const all = { simple: rangesOf(inOrder, shapes, 'simple'), far: rangesOf(inOrder, shapes, 'far') };
  const whole = all.simple(0, pieces.length).count;
  /** The pieces that the meshes draw. */
  const drawnBy = (group: Object3D) => (group.children as Mesh[]).filter((mesh) => mesh.visible).flatMap(({ geometry: { index, drawRange: { start, count } } }) => {
    const version = index!.count === whole ? 'simple' : 'far';
    return inOrder.flatMap((piece, i) => {
      const one = all[version](i, 1);
      return one.start >= start && one.start + one.count <= start + count ? [{ piece, version }] : [];
    });
  });
  const camera = new PerspectiveCamera(70, 16 / 9, 0.1, 2000);
  const light = new DirectionalLight();
  Object.assign(light.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 400 });
  light.shadow.camera.updateProjectionMatrix();
  const [view, spot] = [new Frustum(), new Vector3()];
  let checked = 0;
  const inside = (frustum: Frustum) => pieces.filter(({ at }) => frustum.containsPoint(spot.set(...at)));
  for (const [x, z] of [[0, 0], [350, 150], [700, 300], [-90, 150], [-130, 100], [900, 0], [350, 150]] as const) {
    for (const yaw of [0, 1, 2, 3, 4, 5]) {
      camera.position.set(x, 1.7, z);
      camera.rotation.set(0, yaw, 0);
      light.target.position.set(x, 0, z);
      light.position.set(x + 100, 150, z + 60);
      choose(x, 1.7, z);
      aim!(camera, light);
      const drawn = drawnBy(shown);
      const held = new Set(drawn.map(({ piece }) => piece));
      expect(held.size).toBe(drawn.length);
      expect(shown.children.length + shadow.children.length).toBe(10);
      view.setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      expect(inside(view).filter((piece) => !held.has(piece))).toEqual([]);
      for (const { piece: { at }, version } of drawn) if (version === 'far') expect(Math.hypot(at[0] - x, at[1] - 1.7, at[2] - z)).toBeGreaterThan(FAR);
      const shading = drawnBy(shadow);
      const dark = new Set(shading.map(({ piece }) => piece));
      expect(dark.size).toBe(shading.length);
      expect(shading.every(({ version }) => version === 'simple')).toBe(true);
      const shaded = inside(light.shadow.getFrustum());
      checked += shaded.length;
      expect(shaded.filter((piece) => !dark.has(piece))).toEqual([]);
    }
  }
  expect(checked).toBeGreaterThan(300);
}, 20_000);
