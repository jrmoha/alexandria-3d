import { Suspense, useMemo } from 'react';
import { type BufferGeometry, CapsuleGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Shape, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import {
  ADDA, ADDA_DOORS, AVERINO, COLUMN, FENCE, LOOK, MUSEUM, PARASKEVAS, PORCH, PORTICO, sideOf, SINIGALLIA, SOCIETE, societeCorner, SUEZ, TOWER, turretAt, TURRET_HALF,
} from './eastPlace.ts';
import { arch, block, deep, flat, pillar, rim } from './geometry/arches.ts';
import { painted } from './geometry/painted.ts';
import { gate, SIGN_LINES, SIGN_Z, stairs } from './medicineModel.ts';
import { FACULTY, GATE, stairsAt } from './medicinePlace.ts';
import { grimy } from './grime.ts';
import { NameText } from './NameText.tsx';
import { Near } from './Near.tsx';
import { surfaceOf } from './materials.ts';

// Read from the photos listed in docs/reference/buildings.md. Heights are estimates.
// Every model stands on y = 0 with its front toward +z, and x = 0 in the middle of its wall.
type Pieces = BufferGeometry[];
const SIDES = [-1, 1];
const DARK = '#262c30';
const TILE = '#9c4f3a';
const IRON = '#1f2122';
const every = <T,>(count: number, make: (i: number) => T) => Array.from({ length: count }, (_, i) => make(i));
const drum = (r0: number, r1: number, low: number, high: number, hex: string, x = 0, z = 0, sides = 20) =>
  painted(new CylinderGeometry(r1, r0, high - low, sides).translate(x, (low + high) / 2, z), hex);

/** The Graeco-Roman Museum: a temple front with six columns, low cream walls, and a band of golden glass above them. */
const CREAM = '#ddd0b2';
const PALE = '#e9e0c8';
function museumWall(length: number, front: boolean): Pieces {
  const clear = (x: number) => !front || Math.abs(x) > PORTICO.wide / 2 + 1.6;
  const bays = Math.round(length / 7);
  const at = (i: number) => ((i + 0.5) / bays - 0.5) * length;
  return [
    block(0, length + 0.3, 0, 1.1, -0.3, 0.16, '#e8e4d8'), block(0, length + 0.7, 7.3, 7.7, -0.3, 0.4, PALE), block(0, length + 0.4, 6.7, 7.3, -0.3, 0.14, PALE),
    block(0, length - 3, 8.6, 11, -0.2, 0.1, '#a98238'), block(0, length + 0.5, 11, 11.4, -0.3, 0.3, PALE),
    ...every(Math.round(length / 2.3), (i) => block(((i + 0.5) / Math.round(length / 2.3) - 0.5) * (length - 3), 0.08, 8.6, 11, 0, 0.16, '#5a4a2c')),
    ...every(bays + 1, (i) => (i / bays - 0.5) * (length - 1)).filter(clear).map((x) => block(x, 0.9, 1.1, 6.7, -0.2, 0.22, PALE)),
    ...every(bays, at).filter(clear).flatMap((x) => [
      block(x, 2.7, 2, 5.5, -0.2, 0.12, PALE), block(x, 3, 5.5, 5.75, -0.2, 0.34, PALE),
      ...SIDES.flatMap((s) => [
        block(x + s * 0.65, 0.8, 2.3, 5.2, 0, 0.14, DARK),
        ...every(4, (k) => block(x + s * 0.65, 0.8, 2.75 + k * 0.62, 2.81 + k * 0.62, 0.1, 0.18, '#4d3f2c')), block(x + s * 0.65, 0.06, 2.3, 5.2, 0.1, 0.18, '#4d3f2c'),
      ]),
    ]),
  ];
}
function temple(): Pieces {
  const [half, deepest] = [PORTICO.wide / 2, PORTICO.deep];
  const gable = new Shape();
  gable.moveTo(-half, 0);
  gable.lineTo(half, 0);
  gable.lineTo(0, 3.1);
  const roof = (z: number, depth: number, y: number, hex: string, scale = 1) =>
    painted(new ExtrudeGeometry(gable, { depth, bevelEnabled: false }).scale(scale, scale, 1).translate(0, y, z), hex);
  // The Greek letter sigma isn't in our font, so it's made of four strokes.
  const [ink, line] = ['#85704a', 9.43];
  const sigma = SIDES.map((s) => block(0, 0.46, line + s * 0.28 - 0.05, line + s * 0.28 + 0.05, deepest - 0.6, deepest - 0.54, ink));
  const strokes = SIDES.map((s) => painted(new CylinderGeometry(0.05, 0.05, 0.4, 5).rotateZ(s * 0.785).translate(-0.06, line + s * 0.14, deepest - 0.57), ink));
  return [
    ...every(6, (i) => block(0, PORTICO.wide + 0.4 - i * 0.1, 0, 0.2 * (i + 1), -0.3, deepest + 0.9 - i * 0.34, i % 2 ? '#d8d0bd' : '#e2dbc9')),
    ...every(6, (i) => (i - 2.5) * 2.9).flatMap((x) => pillar(x, deepest - 1.3, 1.2, 8.5, 0.6, PALE, CREAM)),
    ...SIDES.flatMap((s) => pillar(s * 7.25, 1.2, 1.2, 8.5, 0.6, PALE, CREAM)),
    block(0, PORTICO.wide, 8.5, 9.75, -0.3, deepest - 0.6, PALE), block(0, PORTICO.wide + 0.7, 9.75, 10.1, -0.3, deepest - 0.2, CREAM),
    roof(-6, deepest + 5.7, 10.1, PALE), roof(deepest - 0.32, 0.05, 10.35, '#cfc1a0', 0.82),
    ...sigma, ...strokes,
    // The way in.
    block(0, 4, 1.2, 7, -0.3, 0.3, PALE), block(0, 2.8, 1.2, 6.3, 0, 0.36, '#2b2119'), block(0, 0.1, 1.2, 6.3, 0.3, 0.42, '#6d5535'),
    ...SIDES.map((s) => block(s * 5, 1.5, 2.6, 6, -0.2, 0.3, DARK)),
  ];
}

/** The round corner of the Société Immobilière, under its dome. */
const SAND = '#bfa67f';
const LIGHT = '#d5c29c';
const GREEN = '#3f7a63';
function societe(height: number): Pieces {
  const r = TOWER.radius;
  const [each, dome] = [height / 7, height + 2.6];
  const around = (t: number, pieces: Pieces) => pieces.map((p) => p.rotateY(t));
  const window = (t: number, y: number, hex: string) => around(t, [block(0, 1.5, y + 0.5, y + 3.2, r - 0.4, r + 0.1, LIGHT), block(0, 1.15, y + 0.6, y + 3, r - 0.4, r + 0.15, hex)]);
  const ring = (y: number, out: number, hex: string) => [
    drum(r + out - 0.25, r + out, y, y + 0.25, hex, 0, 0, 24),
    ...every(28, (i) => around(((i + 0.5) / 28 - 0.5) * 3.4, [block(0, 0.12, y + 0.25, y + 1.05, r + out - 0.18, r + out - 0.06, hex)])).flat(),
    drum(r + out, r + out, y + 1.05, y + 1.17, hex, 0, 0, 24),
  ];
  return [
    drum(r, r, 0, height, SAND, 0, 0, 24), drum(r + 0.08, r + 0.08, 0, each * 0.95, '#d9d2c2', 0, 0, 24),
    ...[-0.85, 0, 0.85].flatMap((t) => [
      ...around(t, [block(0, 1.7, 0.2, 3.1, r - 0.4, r + 0.14, DARK)]),
      ...around(t, [deep(rim(0.95, each + 0.5, each + 2.1, each + 3.05, 0.18), r - 0.3, r + 0.14, LIGHT), flat(arch(0.77, each + 0.5, each + 2.1, each + 2.87), r + 0.06, DARK)]),
      ...every(4, (k) => window(t, each * (k + 2), (k * 3 + Math.round(t * 2)) % 4 ? GREEN : '#46545a')).flat(),
      ...window(t, each * 6, '#46545a'),
    ]),
    // A glass and iron roof over the door, one stone balcony, as in the photos.
    drum(r + 1.7, r + 1.5, each + 0.02, each + 0.16, '#3d464a', 0, 0, 24), drum(r + 1.74, r + 1.74, each + 0.16, each + 0.4, IRON, 0, 0, 24),
    ...ring(each * 2, 0.85, LIGHT),
    drum(r + 0.4, r + 0.7, each * 6 - 0.5, each * 6 + 0.1, LIGHT, 0, 0, 24), drum(r + 0.3, r + 0.6, height - 0.4, height + 0.1, LIGHT, 0, 0, 24),
    ...every(8, (i) => around(((i + 0.5) / 8 - 0.5) * 3, pillar(0, r + 0.2, each * 6 + 0.1, height - 0.4, 0.16, LIGHT, LIGHT))).flat(),
    // The dome, with ribs and a small cap.
    drum(r - 0.1, r - 0.1, height, dome, SAND, 0, 0, 24),
    painted(new SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.05, 1).translate(0, dome, 0), LIGHT),
    ...every(8, (i) => painted(new CylinderGeometry(r + 0.06, r + 0.06, 0.16, 24, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).scale(1, 1.05, 1).rotateY((i * Math.PI) / 8).translate(0, dome, 0), SAND)).slice(0, 4),
    drum(0.7, 0.5, dome + 3.4, dome + 4.1, SAND), painted(new SphereGeometry(0.45, 10, 8).translate(0, dome + 4.3, 0), LIGHT),
  ];
}

/** Two narrow towers in the front of the Adda Building, each over a door and under its own tile roof. */
function adda(height: number): Pieces {
  const each = height / 5;
  return ADDA_DOORS.x.flatMap((x) => [
    block(x, 3.8, 0, height + 1.6, -1, 0.55, '#a48a6c'), ...SIDES.map((s) => block(x + s * 1.75, 0.5, each, height + 1.4, 0, 0.75, '#c4b190')),
    ...every(4, (k) => [
      block(x, 1.6, each * (k + 1) + 0.6, each * (k + 1) + 3.1, 0, 0.62, '#cbbba0'), block(x, 1.15, each * (k + 1) + 0.75, each * (k + 1) + 2.9, 0, 0.68, k % 2 ? '#4a7a5e' : '#46545a'),
      block(x, 2.1, each * (k + 1) + 0.35, each * (k + 1) + 0.6, 0, 0.95, '#cbbba0'),
    ]).flat(),
    deep(rim(1.7, 0, 1.9, 3.5, 0.35), 0, 0.95, '#cbbba0', x), flat(arch(1.35, 0, 1.9, 3.15), 0.6, '#231d19', x),
    painted(new CylinderGeometry(0.1, 0.1, 4.6, 6).rotateZ(Math.PI / 2).translate(x, each - 0.05, 1.3), TILE), painted(new CylinderGeometry(0.65, 0.65, 4.4, 3).rotateZ(Math.PI / 2).scale(1, 0.5, 1).translate(x, each, 0.85), TILE),
    // A small round window right under the roof.
    painted(new CylinderGeometry(0.42, 0.42, 0.1, 14).rotateX(Math.PI / 2).translate(x, height + 0.7, 0.58), DARK),
    painted(new CylinderGeometry(0.4, 3.5, 1.5, 4).rotateY(Math.PI / 4).scale(1, 1, 0.75).translate(x, height + 2.3, -0.3), TILE), block(x, 4.7, height + 1.4, height + 1.6, -2, 1.3, '#5d3a2a'),
  ]);
}

/** The Paraskevas Building has a heavy ledge on arms below its top floor, and another over the arches. */
function paraskevas(length: number, height: number): Pieces {
  const each = height / 6;
  const arms = Math.round(length / 1.9);
  return [
    block(0, length + 1.6, each * 5 - 0.1, each * 5 + 0.2, -0.3, 1.15, '#cdb795'), block(0, length + 0.8, each * 5 - 0.7, each * 5 - 0.1, -0.3, 0.4, '#b89f7a'),
    ...every(arms, (i) => block(((i + 0.5) / arms - 0.5) * length, 0.3, each * 5 - 0.65, each * 5 - 0.1, 0.3, 1, '#cdb795')),
    block(0, length + 0.6, each * 2 - 0.2, each * 2 + 0.15, -0.3, 0.55, '#cdb795'),
  ];
}

/** The two angled bays of the Suez Canal Bank, under one dark roof edge. */
function suez(length: number, height: number): Pieces {
  const [r, low] = [2.9, height / 2];
  const face = r * Math.cos(Math.PI / 6);
  const [wall, wood] = ['#a8957c', '#46504d'];
  return [
    ...SIDES.map((s) => s * (length / 2 - r - 0.4)).flatMap((x) => [
      painted(new CylinderGeometry(r, r, height - low - 0.5, 6).rotateY(Math.PI / 6).translate(x, (height + low - 0.5) / 2, 0), wall),
      painted(new CylinderGeometry(r + 0.9, r + 0.7, 0.5, 6).rotateY(Math.PI / 6).translate(x, height - 0.25, 0), '#6a5a4b'),
      ...[-1, 0, 1].flatMap((k) => [0, 1].flatMap((floor) => {
        const y = low + (floor * (height - low)) / 2;
        return [
          block(0, k ? 0.9 : 1.4, y + 0.6, y + 2.9, face - 0.2, face + 0.08, wood),
          ...(k ? [] : [block(0, 1.9, y + 0.3, y + 0.45, face, face + 0.65, wall), block(0, 1.9, y + 1.2, y + 1.26, face + 0.58, face + 0.64, IRON), ...every(9, (i) => block((i - 4) * 0.22, 0.04, y + 0.45, y + 1.2, face + 0.59, face + 0.63, IRON))]),
        ].map((g) => g.rotateY((k * Math.PI) / 3).translate(x, 0, 0));
      })),
    ]),
    block(0, length + 1, height - 0.5, height, -0.5, 1.2, '#6a5a4b'), block(0, length + 0.2, low - 0.55, low, -0.3, 0.5, '#23262a'),
  ];
}

/** The white porch of Villa Sinigallia, with a balcony on top. */
function porch(): Pieces {
  const [half, front] = [PORCH.wide / 2, PORCH.deep];
  const white = '#ece8de';
  return [
    // The wall along the street, with painted railings on it and an open gate.
    ...SIDES.flatMap((s) => {
      const [middle, wide] = [(s * (FENCE.gate + FENCE.half)) / 2, FENCE.half - FENCE.gate];
      return [
        block(middle, wide, 0, 0.9, FENCE.out - 0.2, FENCE.out + 0.2, '#cdb9a2'), block(middle, wide - 0.6, 0.9, 2.2, FENCE.out - 0.05, FENCE.out + 0.05, '#4d7287'), block(middle, wide, 2.2, 2.35, FENCE.out - 0.12, FENCE.out + 0.12, '#c9a35f'),
        ...[FENCE.gate + 0.3, FENCE.half - 0.3].map((x) => block(s * x, 0.6, 0, 2.7, FENCE.out - 0.3, FENCE.out + 0.3, '#c4ad96')),
      ];
    }),
    ...every(4, (i) => block(0, 4.6 - i * 0.2, 0, 0.3 * (i + 1), 0, front + 1.3 - i * 0.35, '#d6d0c2')), block(0, PORCH.wide, 0, 1.3, -0.2, front, '#ddd8cb'),
    ...[-0.95, -0.4, 0.4, 0.95].flatMap((k) => pillar(k * (half - 0.2), front - 0.5, 1.3, 6.1, 0.32, white, '#d9d3c5')),
    block(0, PORCH.wide + 0.3, 6.1, 6.8, -0.2, front + 0.1, white), block(0, PORCH.wide + 0.8, 6.8, 7, -0.2, front + 0.35, '#d9d3c5'),
    block(0, PORCH.wide, 7.95, 8.02, front - 0.05, front + 0.02, IRON), ...every(37, (i) => block((i / 36 - 0.5) * PORCH.wide, 0.04, 7, 8, front - 0.04, front, IRON)),
    ...SIDES.map((s) => block(s * half, 0.06, 7.95, 8.02, 0, front, IRON)), ...SIDES.flatMap((s) => every(10, (i) => block(s * half, 0.04, 7, 8, (i / 10) * front, (i / 10) * front + 0.04, IRON))),
    ...[-3, 0, 3].flatMap((x) => [block(x, 1.8, 1.3, 4.6, -0.1, 0.1, white), block(x, 1.4, 1.35, 4.3, 0, 0.14, DARK), ...[0.8, 1.6, 2.4].map((y) => block(x, 1.4, 1.3 + y, 1.36 + y, 0.1, 0.18, white)), block(x, 0.06, 1.35, 4.3, 0.1, 0.18, white)]),
  ];
}

/** Villa Averino's corner tower, with a pointed red roof. */
const turret = (height: number): Pieces => [
  block(0, TURRET_HALF * 2, 0, height + 2, -TURRET_HALF, TURRET_HALF, '#e6e0d2'), block(0, TURRET_HALF * 2 + 0.8, height + 1.6, height + 2, -TURRET_HALF - 0.4, TURRET_HALF + 0.4, '#d3cab8'),
  painted(new CylinderGeometry(0.06, TURRET_HALF * 1.35, 3.8, 8).translate(0, height + 3.9, 0), TILE), drum(0.05, 0.03, height + 5.6, height + 7.2, IRON, 0, 0, 6),
  ...[0, 1, 2, 3].flatMap((k) => [2, 7].map((y) => block(0, 1, y, y + 2.2, TURRET_HALF - 0.1, TURRET_HALF + 0.06, '#7a5a48').rotateY((k * Math.PI) / 2))),
];

/** The column on Khartoum Square, with a dark lion goddess sitting on two sides of its base. */
function column(): Pieces {
  const [stone, dark, granite] = ['#a48c6c', '#4a4640', '#b7977c'];
  const goddess = [
    block(0, 1.2, 0.9, 1.4, 1.5, 2.7, '#8f8373'), block(0, 0.75, 1.4, 2.35, 1.45, 2.25, dark), block(0, 0.7, 1.4, 2.4, 2.1, 2.5, dark), block(0, 0.6, 1.4, 1.55, 2.4, 2.8, dark),
    painted(new CapsuleGeometry(0.32, 0.7, 4, 10).translate(0, 2.85, 1.75), dark), painted(new SphereGeometry(0.3, 10, 8).scale(1.1, 1.1, 1).translate(0, 3.65, 1.8), dark), block(0, 0.3, 3.5, 3.7, 2, 2.2, dark),
  ];
  return [
    block(0, 5.4, 0, 0.5, -2.7, 2.7, '#8f7a60'), block(0, 4.5, 0.5, 0.95, -2.25, 2.25, '#99836a'),
    painted(new CylinderGeometry(1.85, 2.15, 3.9, 4).rotateY(Math.PI / 4).translate(0, 2.9, 0), stone),
    ...every(5, (i) => block(0, 3.1 - i * 0.09, 1.6 + i * 0.68, 1.63 + i * 0.68, -1.55 + i * 0.045, 1.55 - i * 0.045, '#7f6b52')),
    block(0, 3.3, 4.85, 5.2, -1.65, 1.65, '#8f7a60'), block(0, 2.6, 5.2, 5.8, -1.3, 1.3, stone), drum(1.25, 1.05, 5.8, 6.4, '#8f7a60'),
    drum(0.95, 0.8, 6.4, 17, granite), drum(0.95, 0.95, 16.9, 17.1, dark), drum(0.8, 1.35, 17.1, 18.6, dark, 0, 0, 8), painted(new CylinderGeometry(1.85, 1.5, 0.4, 4).rotateY(Math.PI / 4).translate(0, 18.8, 0), dark),
    ...goddess.flatMap((g) => [g.clone(), g.clone().rotateY(Math.PI)]),
  ];
}

const AT_GATE = [GATE.at];
// The dome's ribs and the glass roof are thin, so both sides are drawn.
const stone = grimy(surfaceOf({ vertexColors: true, side: DoubleSide }));

/** The landmarks in the east of the map, from the Graeco-Roman Museum to the Adda Building, in one shape. */
export function East({ area }: { area: Area }) {
  const { geometry, name } = useMemo(() => {
    const placed = (pieces: Pieces, [x, z]: Pt, turn: number) => pieces.map((g) => (g.index ? g.toNonIndexed() : g).rotateY(turn).translate(x, 0, z));
    const shapes = placed(column(), COLUMN, 0);
    const of = (id: string) => area.buildings.find((b) => b.id === id);
    const front = (id: keyof typeof LOOK, make: (length: number, height: number) => Pieces) => {
      const building = of(id);
      if (!building) return null;
      const side = sideOf(building, LOOK[id]);
      shapes.push(...placed(make(side.length, building.height), side.at, side.turn));
      return side;
    };
    const temple3 = front(MUSEUM, (length) => [...museumWall(length, true), ...temple()]);
    const museum = of(MUSEUM);
    if (museum) for (const look of [[1, -0.4], [0.4, 1], [-0.4, -1]] as Pt[]) {
      const side = sideOf(museum, look);
      shapes.push(...placed(museumWall(side.length, false), side.at, side.turn));
    }
    front(ADDA, (_, height) => adda(height));
    front(PARASKEVAS, paraskevas);
    front(SUEZ, suez);
    front(SINIGALLIA, porch);
    const [round, villa] = [of(SOCIETE), of(AVERINO)];
    if (round) {
      const { at, turn } = societeCorner(round);
      shapes.push(...placed(societe(round.height), at, turn));
    }
    if (villa) shapes.push(...placed(turret(villa.height), turretAt(villa), sideOf(villa, [1, -0.5]).turn));
    const [faculty, tower] = [of(FACULTY), stairsAt(area)];
    if (faculty) shapes.push(...placed(gate(), GATE.at, GATE.turn));
    if (faculty && tower) shapes.push(...placed(stairs(faculty.height), tower, 0));
    return { geometry: mergeGeometries(shapes), name: temple3 };
  }, [area]);
  return (
    <>
      <mesh name="east" geometry={geometry} material={stone} castShadow receiveShadow />
      {name && (
        <group position={[name.at[0], 0, name.at[1]]} rotation-y={name.turn}>
          <Suspense fallback={null}>
            {([['MOY', -1.32], ['EION', 1.32]] as const).map(([text, x]) => (
              <NameText key={text} name={text} fontSize={0.95} color="#6b5836" position={[x, 9.1, PORTICO.deep - 0.55]} />
            ))}
          </Suspense>
        </group>
      )}
      {/* Each line of text is a draw call, and nobody can read them from farther away. */}
      <Near at={AT_GATE} reach={130}>
        <group position={[GATE.at[0], 0, GATE.at[1]]} rotation-y={GATE.turn}>
          <Suspense fallback={null}>
            {SIGN_LINES.map(([text, y, size]) => <NameText key={text} name={text} fontSize={size} color="#25292b" position={[-0.9, y, SIGN_Z]} />)}
          </Suspense>
        </group>
      </Near>
    </>
  );
}
