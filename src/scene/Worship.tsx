import { useFrame } from '@react-three/fiber';
import { useMemo } from 'react';
import {
  BoxGeometry, type BufferGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, ExtrudeGeometry,
  MeshLambertMaterial, Shape, ShapeGeometry, SphereGeometry, TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Area } from '../shared/schema.ts';
import { painted } from './geometry/painted.ts';
import { grimy } from './grime.ts';
import { night } from './night.ts';
import { CATHEDRAL, SYNAGOGUE, worshipFronts } from './worshipPlace.ts';

// Both are modeled around the middle of the entrance wall: x along it, y up, z out of it.
// The shapes are read from the photos listed in docs/reference/buildings.md.
const SIDES = [-1, 1];

/** A block from its middle across, its lower and upper height, and its back and front. */
const block = (x: number, wide: number, low: number, high: number, back: number, front: number, hex: string) =>
  painted(new BoxGeometry(wide, high - low, front - back).translate(x, (low + high) / 2, (back + front) / 2), hex);
const pillar = (x: number, z: number, low: number, high: number, r: number, hex: string, foot: string) => [
  painted(new CylinderGeometry(r * 0.88, r, high - low - 0.8, 12).translate(x, (low + high) / 2, z), hex),
  painted(new CylinderGeometry(r * 1.5, r * 0.88, 0.4, 10).translate(x, high - 0.2, z), foot),
  painted(new CylinderGeometry(r * 1.15, r * 1.35, 0.4, 10).translate(x, low + 0.2, z), foot),
];

/** A round-topped outline standing on `low`. */
function arch(half: number, low: number, spring: number, top: number): Shape {
  const shape = new Shape();
  shape.moveTo(-half, low);
  shape.lineTo(-half, spring);
  shape.absellipse(0, spring, half, top - spring, Math.PI, 0, true);
  shape.lineTo(half, low);
  return shape;
}
/** The rim between two round-topped outlines, open at the bottom. */
function rim(half: number, low: number, spring: number, top: number, thick: number): Shape {
  const shape = arch(half, low, spring, top);
  shape.lineTo(half - thick, low);
  shape.lineTo(half - thick, spring);
  shape.absellipse(0, spring, half - thick, top - spring - thick, 0, Math.PI, false);
  shape.lineTo(-half + thick, low);
  return shape;
}
const deep = (shape: Shape, back: number, front: number, hex: string, x = 0, curveSegments = 20) =>
  painted(new ExtrudeGeometry(shape, { depth: front - back, bevelEnabled: false, curveSegments }).translate(x, 0, back), hex);
const flat = (shape: Shape, z: number, hex: string, x = 0) => painted(new ShapeGeometry(shape, 14).translate(x, 0, z), hex);

const stairs = (count: number, half: number, floor: number, out: number, hex: string) =>
  Array.from({ length: count }, (_, i) =>
    block(0, half * 2, 0, (floor * (count - i)) / count, 0, out * ((i + 1) / count), hex));
const boardPosts = (x: number, z: number) => SIDES.map((s) => block(x + s * 1.6, 0.1, 0, 2.5, z - 0.05, z + 0.05, '#3a3d40'));

type Model = { solid: BufferGeometry; glow: BufferGeometry };

function cathedral(depth: number, height: number): Model {
  const [WALL, RIM, PALE] = ['#e3cda0', '#c3a877', '#ecdcb6'];
  const floor = 1.1;
  const spring = 6.6;
  const half = 8.7;
  const porch = 5.9 + floor;
  const front = new Shape();
  front.moveTo(-half, floor);
  front.lineTo(-half, spring);
  front.absellipse(0, spring, half, height - spring, Math.PI, 0, true);
  for (const [x, y] of [[half, floor], [7.2, floor], [7.2, porch], [-7.2, porch], [-7.2, floor]] as const) front.lineTo(x, y);

  const cross = (x: number, y: number, z: number, size: number) => [
    block(x, 0.17 * size, y, y + size, z - 0.07 * size, z + 0.07 * size, PALE),
    block(x, 0.68 * size, y + 0.56 * size, y + 0.72 * size, z - 0.07 * size, z + 0.07 * size, PALE),
    ...[[0, 1], [-0.36, 0.64], [0.36, 0.64]].flatMap(([dx = 0, dy = 0]) => [[-0.1, 0], [0.1, 0], [0, 0.1], [0, -0.1]].map(([ex = 0, ey = 0]) =>
      painted(new SphereGeometry(0.09 * size, 7, 5).scale(1, 1, 0.8).translate(x + (dx + ex) * size, y + (dy + ey) * size, z), PALE))),
  ];
  /** A framed window with a stone lattice. The dark part behind it glows at night. */
  const lattice = (x: number, wide: number, low: number, high: number) => [
    ...Array.from({ length: Math.round((wide * 2) / 0.3) - 1 }, (_, i) => block(x - wide + (i + 1) * 0.3, 0.07, low, high, 0.04, 0.1, PALE)),
    ...Array.from({ length: Math.round((high - low) / 0.3) - 1 }, (_, i) => block(x, wide * 2, low + (i + 1) * 0.3, low + (i + 1) * 0.3 + 0.07, 0.04, 0.1, PALE)),
  ];
  const towers = SIDES.flatMap((s) => {
    const [x, z] = [s * 7, -14];
    const drum = (r0: number, r1: number, low: number, high: number, hex: string) =>
      painted(new CylinderGeometry(r1, r0, high - low, 8).rotateY(Math.PI / 8).translate(x, (low + high) / 2, z), hex);
    return [
      drum(1.55, 1.55, 6, 18.2, WALL), drum(1.9, 1.75, 14.6, 15, PALE), drum(1.75, 1.95, 18.2, 18.7, PALE),
      ...[0, 1, 2, 3].map((k) => painted(new BoxGeometry(0.6, 1.9, 3.1).translate(0, 16.7, 0).rotateY((k * Math.PI) / 4).translate(x, 0, z), '#4a3a28')),
      painted(new ConeGeometry(1.75, 4.2, 8).rotateY(Math.PI / 8).translate(x, 20.8, z), WALL),
      painted(new CylinderGeometry(0.3, 0.45, 0.4, 8).translate(x, 22.9, z), PALE),
      ...cross(x, 23, z, 1.5),
    ];
  });
  /** Carved stone along the rim: flowers between small knobs. */
  const [across, up] = [half - 0.37, height - spring - 0.32];
  const around = 74;
  const carved: [number, number, number][] = [
    ...SIDES.flatMap((s) => Array.from({ length: 17 }, (_, i): [number, number, number] => [s * across, floor + 0.25 + i * 0.32, 0])),
    ...Array.from({ length: around + 1 }, (_, i): [number, number, number] => {
      const t = (i * Math.PI) / around;
      return [Math.cos(t) * across, spring + Math.sin(t) * up, t];
    }),
  ];
  const carving = carved.flatMap(([x, y, t], i) => {
    const out = [Math.cos(t), Math.sin(t)] as const;
    return [
      painted(new CylinderGeometry(0.11, 0.15, 0.07, 6).rotateX(Math.PI / 2).rotateZ(t).translate(x, y, 0.33), i % 2 ? '#d8c193' : '#cbb283'),
      ...SIDES.map((s) => painted(new BoxGeometry(0.13, 0.13, 0.05).rotateZ(t + Math.PI / 4).translate(x + out[0] * s * 0.34, y + out[1] * s * 0.34, 0.31), '#d2ba8c')),
    ];
  });
  /** Stone walls beside the steps, with a row of openings between two posts. */
  const parapets = SIDES.flatMap((s) => {
    const x = s * 10.2;
    return [
      block(x, 0.5, 0, 0.75, 0, 3, WALL), block(x, 0.62, 1.55, 1.75, 0, 3, PALE),
      ...[0.35, 2.7].flatMap((z) => [block(x, 0.8, 0, 1.95, z - 0.35, z + 0.35, WALL), block(x, 0.95, 1.95, 2.1, z - 0.42, z + 0.42, PALE)]),
      ...[0.95, 1.3, 1.65, 2, 2.3].map((z) => block(x, 0.34, 0.75, 1.55, z - 0.07, z + 0.07, PALE)),
    ];
  });
  const solid = mergeGeometries([
    deep(front, -3.2, 0, WALL),
    deep(arch(half - 0.15, 0, spring, height - 0.15), -5.2, -3.2, WALL),
    // Behind the front, the vault steps outward twice.
    deep(arch(half + 0.35, 0, spring, height + 0.05), -7.4, -5.2, WALL), deep(arch(half + 0.8, 0, spring, height + 0.2), -depth, -7.4, WALL),
    ...carving, ...parapets,
    deep(rim(half + 0.2, floor, spring, height + 0.25, 1.15), 0, 0.3, RIM),
    ...SIDES.flatMap((s) => [
      block(s * (half + 1.9), 4.1, 0, 7.2, -depth, -9, WALL), block(s * (half + 1.9), 4.4, 7.2, 7.5, -depth, -8.9, PALE),
      ...Array.from({ length: Math.floor((depth - 14) / 5) }, (_, i) => [
        block(s * (half + 3.96), 0.1, 2.6, 5.4, -14.2 - i * 5, -12.6 - i * 5, RIM),
        block(s * (half + 3.98), 0.12, 2.8, 5.2, -14 - i * 5, -12.8 - i * 5, '#3a3024'),
      ]).flat(),
    ]),
    // The photos don't show the far end, so it only repeats the three windows.
    ...[[0, 1.55, 14.3], [-4.6, 1.15, 11], [4.6, 1.15, 11]].flatMap(([x = 0, wide = 0, top = 0]) => [
      deep(rim(wide, 7.6, top - wide, top, 0.26), -depth - 0.14, -depth, RIM, x, 12),
      deep(arch(wide * 0.5, 8.2, top - wide - 0.4, top - 0.9), -depth - 0.06, -depth, '#3a3024', x, 12),
    ]),
    block(0, half * 2, 0, floor, -3.2, 0, '#cfc6b2'),
    ...stairs(6, 9.3, floor, 2.7, '#d8d2c4'),
    ...[-6.5, -3.4, -2.4, 2.4, 3.4, 6.5].flatMap((x) => pillar(x, -0.55, floor, porch, 0.33, '#d3d3cf', '#d9c79c')),
    // Three wooden doors at the back of the porch.
    ...[-4.7, 0, 4.7].flatMap((x) => {
      const high = x ? 3.9 : 4.5;
      return [block(x, 2.5, floor, high + 0.3, -3.2, -3.08, PALE), block(x, 1.9, floor, high, -3.1, -3.02, x ? '#7a4a28' : '#2a1b11'), block(x, 0.06, floor, high, -3.05, -2.99, '#2f1c10')];
    }),
    // The windows and the clock.
    ...[[0, 1.55, 14.3], [-4.6, 1.15, 11], [4.6, 1.15, 11]].map(([x = 0, wide = 0, top = 0]) => deep(rim(wide, 7.6, top - wide, top, 0.26), 0, 0.16, RIM, x, 12)),
    ...lattice(0, 0.75, 8, 11.6), ...lattice(-4.6, 0.55, 8.2, 9.9), ...lattice(4.6, 0.55, 8.2, 9.9),
    painted(new CylinderGeometry(0.86, 0.86, 0.14, 24).rotateX(Math.PI / 2).translate(0, 12.6, 0.07), RIM),
    painted(new CylinderGeometry(0.72, 0.72, 0.2, 24).rotateX(Math.PI / 2).translate(0, 12.6, 0.08), '#f3f1ea'),
    ...Array.from({ length: 12 }, (_, i) => painted(new BoxGeometry(0.05, 0.13, 0.02).translate(0, 0.6, 0).rotateZ((i * Math.PI) / 6).translate(0, 12.6, 0.19), '#26221c')),
    painted(new BoxGeometry(0.06, 0.52, 0.02).translate(0, 0.24, 0).translate(0, 12.6, 0.2), '#26221c'),
    painted(new BoxGeometry(0.07, 0.38, 0.02).translate(0, 0.17, 0).rotateZ(2.1).translate(0, 12.6, 0.2), '#26221c'),
    block(0, 1.3, height, height + 0.5, -0.9, 0.2, PALE), ...cross(0, height + 0.45, -0.3, 3.6),
    ...towers,
    ...boardPosts(11.4, 3.7),
  ]);
  const glow = mergeGeometries([
    ...[[0, 0.75, 8, 11.6], [-4.6, 0.55, 8.2, 9.9], [4.6, 0.55, 8.2, 9.9]].map(([x = 0, wide = 0, low = 0, high = 0]) => flat(arch(wide, low, high - 0.1, high + wide * 0.6), 0.03, '#3a3024', x)),
    ...[-4.9, 0, 4.9].map((x) => painted(new SphereGeometry(0.2, 8, 6).translate(x, porch - 0.7, -1.4), '#efe6cf')),
  ]);
  return { solid, glow };
}

function synagogue(): Model {
  const [WALL, TRIM, OCHRE, EAVE] = ['#dccfb3', '#e8ddc4', '#c39355', '#8a4e38'];
  const floor = 1.6;
  const center = 12.3;
  const star = [0, Math.PI].map((turn) => painted(new TorusGeometry(0.42, 0.045, 4, 3).rotateZ(Math.PI / 2 + turn).translate(0, 19.1, 1.4), TRIM));
  const attic = new Shape();
  attic.moveTo(4.3, 17.9);
  for (const [x, y] of [[4.3, 19.9], [2.4, 20.1], [0, 20.8], [-2.4, 20.1], [-4.3, 19.9], [-4.3, 17.9]] as const) attic.lineTo(x, y);
  const solid = mergeGeometries([
    // Two broad piers and the wall between them.
    ...SIDES.flatMap((s) => [
      block(s * 4.75, 2.5, 0, 17.2, -4, 1.7, WALL), block(s * 4.75, 1.7, floor + 1.4, 10.6, 1.7, 1.8, TRIM),
      block(s * 4.75, 1.7, 12.6, 16.4, 1.7, 1.8, TRIM), block(s * 4.75, 2.9, 11.1, 11.7, -4, 2.05, TRIM), block(s * 4.75, 3, 11.7, 11.8, -4, 2.15, EAVE),
      // Lanterns on brackets.
      block(s * 4.75, 0.07, 7.3, 7.4, 1.8, 2.5, '#23312c'), block(s * 4.75, 0.26, 6.6, 7.2, 2.3, 2.56, '#23312c'),
    ]),
    block(0, 7, 6.2, 17.2, -4, 0.9, WALL),
    block(0, 12.6, 17.2, 17.8, -4, 2.3, TRIM), block(0, 12.8, 17.8, 17.9, -4, 2.45, EAVE),
    ...SIDES.map((s) => block(s * 5.2, 1.4, 17.9, 18.7, 0.9, 1.7, TRIM)),
    deep(attic, -4, 1.2, WALL), block(0, 4, 18.4, 19.8, 1.2, 1.3, TRIM), block(0, 3.7, 18.55, 19.65, 1.3, 1.34, '#cbbc9b'), ...star,
    ...SIDES.map((s) => block(s * 3.4, 2, 19.95, 20.1, -4, 1.45, EAVE)),
    // The big window: a rim, two stone columns and rings of tracery.
    deep(rim(3.45, 8.5, center, center + 3.45, 0.5), 0.9, 1.3, TRIM), block(0, 0.6, 15.4, 16.2, 0.9, 1.5, TRIM),
    block(0, 0.16, 8.5, 12.9, 0.95, 1.12, TRIM), ...SIDES.flatMap((s) => [
      block(s * 1.55, 0.3, 8.5, 12.2, 0.95, 1.25, TRIM), block(s * 1.55, 0.6, 12.1, 12.5, 0.95, 1.35, TRIM),
      painted(new TorusGeometry(0.72, 0.08, 4, 12, Math.PI).translate(s * 0.76, 12.4, 1.02), TRIM),
      painted(new CylinderGeometry(0.42, 0.42, 0.1, 14).rotateX(Math.PI / 2).translate(s * 3, 16.1, 0.92), TRIM),
      painted(new CylinderGeometry(0.28, 0.28, 0.12, 14).rotateX(Math.PI / 2).translate(s * 3, 16.1, 0.93), '#2a2a28'),
    ]),
    ...[0.1, 0.3, 0.5, 0.7, 0.9].map((k) => painted(new TorusGeometry(0.5, 0.08, 4, 14).translate(
      Math.cos(k * Math.PI) * 2.25, center + Math.sin(k * Math.PI) * 2.25, 1.02), TRIM)),
    // A small railing, the beam with its inscription left blank, and the porch.
    block(0, 6.9, 8.25, 8.45, 0.9, 1.45, TRIM), block(0, 6.9, 7.45, 7.6, 0.9, 1.45, TRIM),
    ...Array.from({ length: 20 }, (_, i) => block((i - 9.5) * 0.33, 0.12, 7.6, 8.25, 1.1, 1.25, TRIM)),
    block(0, 7, 6.1, 7.45, 0, 1.35, TRIM), block(0, 3.2, 6.45, 7.1, 1.35, 1.4, '#d2ab8e'),
    block(0, 7, floor, 6.1, 0, 0.06, '#8c8168'), block(0, 2.5, floor, 5.3, 0.06, 0.14, TRIM), block(0, 1.8, floor, 4.9, 0.1, 0.2, '#4a2413'),
    block(0, 0.05, floor, 4.9, 0.18, 0.23, '#1c0d07'),
    ...[-3.1, -1.25, 1.25, 3.1].flatMap((x) => pillar(x, 0.95, floor, 6.1, 0.36, OCHRE, TRIM)),
    block(0, 12, 0, floor, 0, 1.7, '#d8cdb4'),
    ...stairs(9, 5.4, floor, 4.8, '#e2dccd'),
    ...SIDES.flatMap((s) => [
      block(s * 5.8, 0.8, 0, floor + 0.7, 0, 4.8, WALL), block(s * 5.8, 1, floor + 0.7, floor + 0.85, 0, 4.9, TRIM),
      painted(new CylinderGeometry(0.42, 0.14, 0.6, 10).translate(s * 5.8, floor + 1.45, 4.1), '#e9e6de'),
    ]),
    ...boardPosts(9.5, 4),
  ]);
  const glow = mergeGeometries([
    flat(arch(2.96, 8.5, center, center + 2.96), 0.94, '#2b3436'),
    painted(new CircleGeometry(0.16, 8).translate(0, 5.6, 1.1), '#efe6cf'),
  ]);
  return { solid, glow };
}

const stone = grimy(new MeshLambertMaterial({ vertexColors: true }));
const lit = new MeshLambertMaterial({ vertexColors: true, emissive: '#ffcf85' });

/** St. Mark's Cathedral and the front of the Eliyahu Hanavi synagogue, on their places in OSM. */
export function Worship({ area }: { area: Area }) {
  const models = useMemo(() => worshipFronts(area).map(({ id, building, wall, at }) => {
    const depth = Math.max(...building.outer.map((p) => Math.abs((p[0] - at[0]) * wall.normal[0] + (p[1] - at[1]) * wall.normal[1])));
    return { id, at, turn: wall.turn, ...(id === CATHEDRAL ? cathedral(depth, building.height) : synagogue()) };
  }), [area]);
  useFrame(() => {
    lit.emissiveIntensity = night.value * 0.85;
  });
  return models.map(({ id, at, turn, solid, glow }) => (
    <group key={id} position={[at[0], 0, at[1]]} rotation-y={turn} name={id === SYNAGOGUE ? 'synagogue' : 'cathedral'}>
      <mesh geometry={solid} material={stone} castShadow receiveShadow />
      <mesh geometry={glow} material={lit} />
    </group>
  ));
}
