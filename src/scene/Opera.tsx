import { useFrame } from '@react-three/fiber';
import { Suspense, useMemo } from 'react';
import {
  type BufferGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, Path, Shape, SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { arch, block, deep, flat, pillar, rim } from './geometry/arches.ts';
import { painted } from './geometry/painted.ts';
import { grimy } from './grime.ts';
import { NameText } from './NameText.tsx';
import { night } from './night.ts';
import { ARCH, GATE, gateFront, HALL_FRONT, hallFront, MIDDLE, NUBAR_HALF, nubarAt, PIER } from './operaPlace.ts';
import { surfaceOf } from './materials.ts';

// Read from the photos listed in docs/reference/buildings.md. x is along the wall from its middle, y is up
// and z is out of the wall. All sizes inside the OSM outlines are estimates.
const SIDES = [-1, 1];
const [CREAM, WHITE, GOLD, DOOR, CURTAIN] = ['#ead6a4', '#f1ede2', '#b98f42', '#1f2622', '#c9c7ba'];
const DOORS = [-5.6, 0, 5.6];
const PIERS = [-8.4, -2.8, 2.8, 8.4];

/** A flat wall with round-topped openings. */
function pierced(half: number, high: number, openings: { x: number; half: number; spring: number }[]): Shape {
  const wall = new Shape();
  wall.moveTo(-half, 0);
  for (const [x, y] of [[half, 0], [half, high], [-half, high]] as const) wall.lineTo(x, y);
  for (const o of openings) {
    const hole = new Path();
    hole.moveTo(o.x - o.half, 0.02);
    hole.lineTo(o.x - o.half, o.spring);
    hole.absarc(o.x, o.spring, o.half, Math.PI, 0, true);
    hole.lineTo(o.x + o.half, 0.02);
    wall.holes.push(hole);
  }
  return wall;
}

/** A spiky plant in a clay pot. */
const potted = (x: number, z: number, size: number) => [
  painted(new CylinderGeometry(0.3 * size, 0.22 * size, 0.5 * size, 10).translate(x, 0.25 * size, z), '#a8553a'),
  painted(new CylinderGeometry(0.04, 0.05, 0.7 * size, 5).translate(x, 0.8 * size, z), '#6b5a3c'),
  ...Array.from({ length: 11 }, (_, i) => painted(new ConeGeometry(0.05 * size, 0.85 * size, 4).translate(0, 0.42 * size, 0)
    .rotateX(0.35 + (i % 3) * 0.42).rotateY(i * 2.4).translate(x, 1.1 * size, z), i % 2 ? '#4f7a3a' : '#6a9348')),
];

function hallModel(length: number, height: number) {
  const gable = new Shape();
  gable.moveTo(-4.5, 11.2);
  gable.lineTo(4.5, 11.2);
  gable.lineTo(0, 12.7);
  const inner = new Shape();
  inner.moveTo(-3.4, 11.35);
  inner.lineTo(3.4, 11.35);
  inner.lineTo(0, 12.4);
  const { half } = MIDDLE;
  const wing = (half + length / 2) / 2;
  const wide = length / 2 - half;
  const solid = [
    deep(pierced(half, 8.2, DOORS.map((x) => ({ x, half: 1.75, spring: 4.7 }))), 0, 0.7, CREAM, 0, 18),
    ...DOORS.flatMap((x) => [
      deep(rim(2.2, 4.7, 4.7, 6.9, 0.45), 0.7, 0.82, '#f0dfb2', x, 18), deep(rim(1.86, 4.7, 4.7, 6.56, 0.12), 0.8, 0.88, GOLD, x, 18),
      flat(arch(1.75, 0, 4.7, 6.45), 0.06, DOOR, x),
      block(x, 0.08, 0, 4.5, 0.06, 0.16, '#101412'), block(x, 3.5, 4.35, 4.6, 0.06, 0.3, '#2d3530'),
      ...SIDES.flatMap((s) => [0.9, 2, 3.1].map((y) => block(x + s * 0.85, 1.15, y - 0.42, y + 0.42, 0.06, 0.12, '#33403a'))),
      block(x, 3.7, 0, 0.16, 0, 1, '#cfc6b2'),
    ]),
    ...PIERS.flatMap((x) => [
      block(x, 1.7, 0, 0.95, 0.7, 1.4, '#dcc796'), block(x, 1.8, 0.95, 1.08, 0.7, 1.45, WHITE),
      ...SIDES.flatMap((s) => pillar(x + s * 0.48, 1.08, 1.08, 4.05, 0.2, WHITE, GOLD)),
      block(x, 1.8, 4.05, 4.45, 0.7, 1.35, WHITE), block(x, 2, 4.45, 4.65, 0.7, 1.5, WHITE),
      // A carved mask between the arches.
      block(x, 1.15, 6.15, 7.75, 0.7, 0.8, GOLD), painted(new SphereGeometry(0.32, 10, 8).scale(1, 1.3, 0.6).translate(x, 6.95, 0.84), '#e0c078'),
      painted(new ConeGeometry(0.2, 0.5, 8).rotateX(Math.PI).translate(x, 6.45, 0.88), '#d1ac60'),
    ]),
    block(0, half * 2 + 0.2, 8, 8.12, 0, 0.8, GOLD), block(0, half * 2 + 0.5, 8.2, 8.75, 0, 1.15, WHITE), block(0, half * 2 + 0.8, 8.75, 8.95, 0, 1.45, WHITE),
    block(0, half * 2, 8.95, 9.75, -0.4, 0.6, CREAM), block(0, half * 2 - 1, 9.25, 9.5, 0.6, 0.66, GOLD),
    // The gable with the old name.
    block(0, 7.4, 8.95, 11.2, -0.8, 0.8, CREAM), deep(gable, -0.8, 1.15, '#f0dfb2'), deep(inner, 1.15, 1.2, GOLD),
    ...SIDES.flatMap((s) => [2.55, 3.4].flatMap((x) => [block(s * x, 0.5, 9.1, 10.9, 0.8, 0.98, '#dcbf7c'), block(s * x, 0.62, 10.9, 11.2, 0.8, 1.05, GOLD)])),
    block(0, 4.4, 9.2, 11.05, 0.8, 0.86, GOLD), block(0, 3.9, 9.4, 10.7, 0.86, 0.93, '#e3c88c'),
    ...SIDES.flatMap((s) => [6.6, 8.2].flatMap((x, i) => [
      painted(new CylinderGeometry(0.03, 0.03, 2, 5).translate(s * x, 10.7, 0), '#d8d5cc'),
      block(s * x + 0.3, 0.55, 10.7, 11.6, -0.03, 0.03, i ? '#b3202a' : s < 0 ? '#2c4a8c' : '#e8e3d2'),
    ])),
    // Two floors of windows on each wing.
    ...SIDES.flatMap((s) => {
      const x = s * wing;
      return [
        deep(rim(1.75, 5.2, 5.4, 7.15, 0.3), 0, 0.14, '#f0dfb2', x, 14), flat(arch(1.45, 5.2, 5.4, 6.85), 0.04, '#2b3130', x),
        block(x, wide, 4.55, 4.75, 0, 0.25, WHITE), block(x, wide, 4.95, 5.05, 0, 0.12, GOLD),
        ...SIDES.flatMap((k) => [block(x + k * 1.25, 0.55, 1, 3.7, 0, 0.18, '#c99c4c')]), block(x, 3.4, 3.7, 4.05, 0, 0.28, GOLD), block(x, 1.9, 1, 3.7, 0, 0.06, '#262c2a'),
        block(x, 0.12, 1, 3.7, 0.06, 0.12, WHITE),
        block(x, wide, 8.2, 8.75, 0, 0.3, WHITE), block(x, wide, 8, 8.1, 0, 0.14, GOLD),
        ...[-1.25, 0, 1.25].map((k) => block(x + k, k ? 0.6 : 1.4, 9.3, 11, 0, 0.06, '#2b3130')), block(x, 3.6, 9.12, 9.28, 0, 0.2, WHITE),
        block(x, wide + 0.3, height - 0.55, height - 0.35, 0, 0.3, '#d9bf86'), block(x, wide + 0.4, height - 0.3, height + 0.35, -0.3, 0.45, CREAM),
        ...[1.6, 2.4, 3.2, 5.8, 6.5, 7.2].flatMap((y) => SIDES.map((k) => block(x + k * (wide / 4 + 0.95), wide / 2 - 2, y, y + 0.04, 0, 0.02, '#c4ae7c'))),
        block(x, wide, 0, 0.8, 0, 0.14, '#d4bf90'),
      ];
    }),
    ...[-7.4, -3.9, -1.7, 1.7, 3.9, 7.4].flatMap((x, i) => potted(x, 1.85, 0.95 + (i % 3) * 0.2)),
  ];
  const glow = [
    ...DOORS.flatMap((x) => [-1.05, -0.35, 0.35, 1.05].map((k) => block(x + k, 0.5, 4.75, Math.abs(k) > 1 ? 5.75 : 6.15, 0.08, 0.14, CURTAIN))),
    ...PIERS.flatMap((x) => [painted(new CylinderGeometry(0.17, 0.11, 0.5, 6).translate(x, 3.1, 1.55), '#e9dcae'), block(x, 0.05, 3.35, 3.8, 1.5, 1.55, '#2a2a28')]),
  ];
  return { solid: mergeGeometries(solid), glow: mergeGeometries(glow) };
}

/** The arch in the Cordahi Building and the vaulted passage behind it. */
function gateModel(length: number, height: number) {
  const [STONE, PALE, DARK] = ['#b8ab95', '#cdc2ac', '#8f836f'];
  const { cut, open } = ARCH;
  const [spring, low] = [5.1, 8.2];
  const opening = pierced(cut, low, [{ x: 0, half: open + 0.1, spring }]);
  const rib = (z: number) => deep(opening, z - 0.5, z, '#e3dccb', 0, 14);
  const ribs = [0.25, 0.5, 0.75].map((t) => -length * t);
  const solid = [
    block(0, cut * 2, low, height, -length, 0, STONE), block(0, cut * 2 + 0.2, height - 0.3, height + 0.05, -length - 0.2, 0.25, PALE),
    deep(opening, -0.9, 0.06, STONE, 0, 20), deep(opening, -length - 0.02, -length + 0.8, PALE, 0, 20), ...ribs.map(rib),
    deep(rim(open + 0.75, 0, spring, spring + open + 0.75, 0.65), 0.06, 0.2, '#c9b78f', 0, 20),
    // Inside: walls with pairs of white columns, a beam on top of them and a pale ceiling.
    ...SIDES.flatMap((s) => [
      block(s * (cut - 0.2), 0.4, 0, low, -length + 0.8, -0.9, '#d6c49c'), block(s * (cut - 0.35), 0.8, 4.6, 5.1, -length + 0.8, -0.9, '#efebe0'),
      ...[0, ...ribs].flatMap((z) => [1.5, 2.5, 5, 6].flatMap((k) => pillar(s * (open + 0.35), z - k, 0.1, 4.6, 0.2, '#ece8dc', '#e3dccb'))),
    ]),
    block(0, cut * 2, 7.4, low, -length + 0.8, -0.9, '#e3dccb'),
    // Stone piers in rows of blocks, with pairs of brackets under a heavy balcony.
    ...SIDES.flatMap((s) => {
      const x = s * (cut + PIER / 2);
      return [
        block(x, PIER, 0, 7, 0, 0.35, STONE), block(x, 2.05, 0, 1.1, 0, 0.42, '#3a3b3d'), block(x, 2.2, 6.9, 7.1, 0, 0.55, PALE),
        ...Array.from({ length: 9 }, (_, i) => block(x, 2.02, 1.6 + i * 0.6, 1.64 + i * 0.6, 0.3, 0.36, DARK)),
        ...SIDES.flatMap((k) => [block(x + k * 0.5, 0.6, 7.1, 8.2, 0, 0.8, PALE), painted(new CylinderGeometry(0.3, 0.3, 0.62, 10).rotateZ(Math.PI / 2).translate(x + k * 0.5, 7.9, 0.75), PALE)]),
        block(x, 1.6, 8.7, 9.65, 0.9, 1.35, PALE), block(x, 1.3, 9.65, height - 1, 0, 0.16, '#c2b69f'),
      ];
    }),
    block(0, 0.9, 7.2, 8.3, 0, 0.5, PALE), painted(new SphereGeometry(0.4, 10, 8).scale(0.8, 1.2, 0.5).translate(0, 7.7, 0.5), '#ddd3bd'),
    ...SIDES.map((s) => painted(new CylinderGeometry(0.3, 0.3, 0.16, 14).rotateX(Math.PI / 2).translate(s * 1.5, 7.75, 0.12), PALE)),
    block(0, cut * 2 + 4.6, 8.2, 8.5, 0, 1.2, PALE), block(0, cut * 2 + 4.9, 8.5, 8.7, 0, 1.45, PALE),
    block(0, cut * 2 - 0.4, 8.7, 9.45, 1, 1.2, PALE), block(0, 4.4, 9.45, 9.7, 1, 1.2, PALE),
    ...[9.7, 13.1, 16.4].flatMap((y) => SIDES.flatMap((s) => [
      block(s * 1.35, 1.5, y - 0.1, y + 2.2, 0, 0.06, PALE), block(s * 1.35, 1.15, y, y + 2.05, 0, 0.1, '#3d4a50'), block(s * 1.35, 1.8, y - 0.25, y - 0.1, 0, 0.3, PALE),
      block(s * 1.35, 0.06, y, y + 2.05, 0.1, 0.13, '#2a3236'),
    ])),
    deep(arch(open - 0.15, 4.75, spring, spring + open - 0.25), -0.5, -0.4, '#4d5358', 0, 16),
    ...[13.1, 16.4].flatMap((y) => SIDES.map((s) => block(s * 1.35, 1.15, y, y + 2.05, -length - 0.06, -length, '#3d4a50'))),
  ];
  const glow = [0.12, 0.37, 0.62, 0.87].map((t) => painted(new SphereGeometry(0.2, 8, 6).translate(0, 6.6, -length * t), '#f0e8d0'));
  return { solid: mergeGeometries(solid), glow: mergeGeometries(glow) };
}

/** Nubar Pasha in an armchair, on a tall stone base with a white plate. */
const nubar = (() => {
  const [BRONZE, STONE] = ['#2c2724', '#c0a077'];
  const y = 2.75;
  const box = (x: number, low: number, high: number, z: number, wide: number, long: number, hex = BRONZE) => block(x, wide, low, high, z - long / 2, z + long / 2, hex);
  const limb = (r: number, long: number, x: number, up: number, z: number, tilt = 0, lean = 0) =>
    painted(new CapsuleGeometry(r, long, 4, 8).rotateX(tilt).rotateZ(lean).translate(x, y + up, z), BRONZE);
  const h = NUBAR_HALF;
  return mergeGeometries([
    box(0, 0, 0.3, 0, h * 2, h * 2, '#a98a63'), box(0, 0.3, 0.55, 0, h * 1.75, h * 1.75, STONE),
    painted(new CylinderGeometry(1.32, 1.6, 1.8, 4).rotateY(Math.PI / 4).translate(0, 1.45, 0), STONE),
    box(0, 2.3, 2.5, 0, 2.05, 2.05, '#cdb089'), box(0, 2.5, 2.7, 0, 2.3, 2.3, STONE), box(0, 1.15, 1.6, 1.08, 0.7, 0.12, '#e6e2d6'),
    box(0, 2.7, y + 0.06, 0, 1.75, 1.9),
    // The chair, then the man: a long coat, one arm on the chair, a round face and a fez.
    box(0, y, y + 0.85, -0.35, 1.25, 1), box(0, y + 0.85, y + 2, -0.82, 1.2, 0.16), ...SIDES.map((s) => box(s * 0.68, y + 0.85, y + 1.25, -0.3, 0.16, 1.05)),
    ...SIDES.flatMap((s) => [limb(0.23, 0.8, s * 0.27, 1.05, 0.2, Math.PI / 2), limb(0.18, 0.7, s * 0.28, 0.52, 0.72), box(s * 0.28, y, y + 0.16, 0.86, 0.28, 0.56)]),
    painted(new CylinderGeometry(0.3, 0.5, 0.85, 10).translate(0, y + 0.55, 0.45), BRONZE),
    painted(new CapsuleGeometry(0.42, 0.7, 4, 12).scale(1.15, 1, 0.85).translate(0, y + 1.7, -0.32), BRONZE),
    limb(0.15, 0.55, -0.56, 1.85, -0.28, 0, -0.25), limb(0.15, 0.55, 0.58, 1.85, -0.28, 0, 0.3),
    limb(0.13, 0.5, -0.5, 1.38, 0.05, 1.2, 0.3), limb(0.13, 0.6, 0.7, 1.4, 0, 1.5),
    painted(new SphereGeometry(0.29, 14, 12).scale(0.9, 1.15, 1).translate(0, y + 2.7, -0.26), BRONZE),
    painted(new CylinderGeometry(0.21, 0.27, 0.32, 14).translate(0, y + 3.05, -0.28), BRONZE),
    ...potted(-1.2, 1.25, 0.6), ...potted(1.2, 1.25, 0.6),
  ]);
})();

const stone = grimy(surfaceOf({ vertexColors: true }));
const lit = surfaceOf({ roughness: 0.35, sheen: 0.6, vertexColors: true, emissive: '#ffcf85' });

/** The Alexandria Opera House, its gate on Al Horeya Road, and the statue of Nubar Pasha between them. */
export function Opera({ area }: { area: Area }) {
  const place = useMemo(() => {
    const [hall, gate] = [HALL_FRONT, GATE].map((id) => area.buildings.find((b) => b.id === id));
    if (!hall || !gate) return null;
    const [front, arched] = [hallFront(hall), gateFront()];
    const parts = [{ ...hallModel(front.length, hall.height), ...front }, { ...gateModel(arched.length, gate.height), ...arched }];
    const at = nubarAt(area);
    // Everything stays where it is, so it's one shape for the stone and one for the lights.
    const placed = (shape: BufferGeometry, [x, z]: Pt, turn: number) => shape.rotateY(turn).translate(x, 0, z);
    return {
      front, arched,
      solid: mergeGeometries([...parts.map((p) => placed(p.solid, p.at, p.turn)), ...(at ? [placed(nubar.clone(), at, front.turn)] : [])]),
      glow: mergeGeometries(parts.map((p) => placed(p.glow, p.at, p.turn))),
    };
  }, [area]);
  useFrame(() => {
    lit.emissiveIntensity = night.value * 0.9;
  });
  if (!place) return null;
  const { front, arched, solid, glow } = place;
  return (
    <>
      <mesh name="opera" geometry={solid} material={stone} castShadow receiveShadow />
      <mesh geometry={glow} material={lit} />
      <Suspense fallback={null}>
        <group position={[front.at[0], 0, front.at[1]]} rotation-y={front.turn}>
          <NameText name="THEATRE" fontSize={0.5} color="#6d5020" position={[0, 10.15, 0.96]} />
          <NameText name="MOHAMED ALY" fontSize={0.5} maxWidth={3.6} color="#6d5020" position={[0, 9.55, 0.96]} />
        </group>
        <group position={[arched.at[0], 0, arched.at[1]]} rotation-y={arched.turn}>
          <NameText name="دار أوبرا الإسكندرية" fontSize={0.5} maxWidth={2.7} color="#c3c8cb" position={[0, 6.35, -0.36]} />
          <NameText name="مسرح سيد درويش" fontSize={0.6} maxWidth={3.3} color="#c3c8cb" position={[0, 5.65, -0.36]} />
          <NameText name="ALEXANDRIA OPERA HOUSE" fontSize={0.4} maxWidth={3.6} color="#c3c8cb" position={[0, 5.05, -0.36]} />
        </group>
      </Suspense>
    </>
  );
}
