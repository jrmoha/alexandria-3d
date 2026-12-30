import { useMemo } from 'react';
import {
  BoxGeometry, type BufferGeometry, CapsuleGeometry, CylinderGeometry, LatheGeometry, SphereGeometry, Vector2,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Area } from '../shared/schema.ts';
import { grimy } from './grime.ts';
import { STATUE_TURN, statueAt, STEPS } from './statuePlace.ts';
import { surfaceOf } from './materials.ts';

const BASE = 9.6;
const STEP = 0.2;

/** A four-sided block that gets narrower toward the top. */
const block = (bottom: number, top: number, y0: number, y1: number) =>
  new CylinderGeometry(top / Math.SQRT2, bottom / Math.SQRT2, y1 - y0, 4).rotateY(Math.PI / 4).translate(0, (y0 + y1) / 2, 0);

const low = STEPS.length * STEP;
const granite: BufferGeometry = mergeGeometries([
  ...STEPS.map((size, i) => block(size, size, i * STEP, (i + 1) * STEP)),
  block(3.6, 3.5, low, low + 0.6), block(2.9, 2.75, low + 0.6, low + 0.9), new BoxGeometry(1.7, 1.5, 1.1).translate(0, low + 0.75, 1.7),
  block(2.45, 2.2, low + 0.7, low + 3), block(2.1, 1.7, low + 3, BASE - 0.35),
  block(1.85, 1.95, BASE - 0.35, BASE),
]);

/** A standing man in a long coat and tarboosh, 4 m tall. Kept simple on purpose. */
const bronze: BufferGeometry = mergeGeometries([
  ...[-0.2, 0.2].flatMap((x) => [
    new CylinderGeometry(0.17, 0.15, 1.5, 8).translate(x, 0.8, 0),
    new BoxGeometry(0.26, 0.16, 0.56).translate(x, 0.08, 0.1),
  ]),
  new LatheGeometry(
    [[0.52, 0.95], [0.47, 1.6], [0.41, 2.1], [0.47, 2.6], [0.5, 2.95], [0.38, 3.18], [0.15, 3.28], [0.13, 3.4]].map(([r = 0, y = 0]) => new Vector2(r, y)), 14,
  ).scale(1, 1, 0.72),
  ...[-1, 1].map((s) => new CapsuleGeometry(0.13, 0.95, 4, 8).rotateZ(s * 0.13).translate(s * 0.6, 2.4, 0.02)),
  ...[-1, 1].map((s) => new CapsuleGeometry(0.11, 0.5, 4, 8).rotateX(-0.5).translate(s * 0.66, 1.62, 0.16)),
  new SphereGeometry(0.25, 12, 10).scale(0.92, 1.15, 1).translate(0, 3.62, 0.03),
  new CylinderGeometry(0.2, 0.25, 0.32, 12).translate(0, 3.98, 0),
]).translate(0, BASE, 0);
/** A relief panel on the back of the base. */
const panel = new BoxGeometry(1.25, 1.3, 0.12).translate(0, low + 1.85, -1.14);
/** In front, on a block of its own, a woman holds up two wings that close to a ring. */
const winged: BufferGeometry = mergeGeometries([
  new CylinderGeometry(0.17, 0.3, 1.1, 10).translate(0, 0.55, 0), new CapsuleGeometry(0.19, 0.4, 4, 10).translate(0, 1.32, 0),
  new SphereGeometry(0.15, 10, 8).scale(0.9, 1.15, 1).translate(0, 1.86, 0.02),
  ...[-1, 1].flatMap((s) => [
    new CapsuleGeometry(0.07, 0.42, 4, 8).rotateZ(s * -1).translate(s * 0.42, 1.68, 0.04),
    new CapsuleGeometry(0.06, 0.42, 4, 8).rotateZ(s * -0.15).translate(s * 0.65, 2.05, 0.04),
    ...Array.from({ length: 9 }, (_, i) => {
      const t = 0.12 + i * 0.27;
      return new BoxGeometry(0.2, 0.5, 0.07).rotateZ(-s * t).translate(s * Math.sin(t) * 0.92, 2.05 + Math.cos(t) * 0.92, -0.06);
    }),
  ]),
]).translate(0, low + 1.5, 1.75);

const stone = grimy(surfaceOf({ color: '#9a6f50' }));
const metal = grimy(surfaceOf({ color: '#4f7364', roughness: 0.55, metalness: 0.35, sheen: 0.8 }));
const figure = mergeGeometries([bronze, panel, winged]);

/** The Saad Zaghloul statue, at its place in OSM. Shape from photos listed in docs/reference/buildings.md. */
export function Statue({ area }: { area: Area }) {
  const at = useMemo(() => statueAt(area), [area]);
  if (!at) return null;
  return (
    <group position={[at[0], 0.06, at[1]]} rotation-y={STATUE_TURN}>
      <mesh geometry={granite} material={stone} castShadow receiveShadow />
      <mesh geometry={figure} material={metal} castShadow />
    </group>
  );
}
