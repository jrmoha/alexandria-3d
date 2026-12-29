import { useFrame } from '@react-three/fiber';
import { Suspense, useMemo } from 'react';
import { CylinderGeometry, ExtrudeGeometry, Shape, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Area } from '../shared/schema.ts';
import { fuelFront, ISLAND, PRICES } from './fuelPlace.ts';
import { block } from './geometry/arches.ts';
import { painted } from './geometry/painted.ts';
import { grimy } from './grime.ts';
import { NameText } from './NameText.tsx';
import { night } from './night.ts';
import { surfaceOf } from './materials.ts';

// Read from the photo listed in docs/reference/buildings.md. x is along the wall from its middle, y is up
// and z is out of the wall. The company's sign is left out, only its name is written.
const [BLUE, YELLOW, WHITE, MARBLE, STEEL] = ['#1d2a78', '#e8c52a', '#e9e8e2', '#25262b', '#8d9296'];
const SIDES = [-1, 1];
const CANOPY = { low: 4.3, high: 6, out: 7 } as const;
const GOODS = ['#e8c52a', '#c23a30', '#3d78b8', '#e9e8e2', '#4d9a62', '#d97a2c'];

/** A flat plate shaped like the roof: straight on the left, round on the right. */
function plate(left: number, right: number, grow: number, low: number, high: number, hex: string) {
  const shape = new Shape();
  const [deep, start] = [CANOPY.out + grow, right - 3];
  shape.moveTo(left - grow, 0);
  shape.lineTo(start, 0);
  shape.absellipse(start, deep / 2, 3 + grow, deep / 2, -Math.PI / 2, Math.PI / 2, false);
  shape.lineTo(left - grow, deep);
  return painted(new ExtrudeGeometry(shape, { depth: high - low, bevelEnabled: false, curveSegments: 20 }).rotateX(Math.PI / 2).translate(0, high, 0), hex);
}
const rod = (x: number, z: number, low: number, high: number, r: number, hex: string) =>
  painted(new CylinderGeometry(r, r, high - low, 10).translate(x, (low + high) / 2, z), hex);

function model(length: number) {
  const half = length / 2;
  const { low, high } = CANOPY;
  const { x, z } = ISLAND;
  const pumps = SIDES.flatMap((s) => {
    const at = x + s * 1.25;
    return [
      block(at, 0.8, 0.2, 1.15, z - 0.28, z + 0.28, '#3a9ac4'), block(at, 0.86, 1.15, 1.3, z - 0.3, z + 0.3, WHITE), block(at, 0.8, 1.3, 1.75, z - 0.24, z + 0.24, YELLOW),
      block(at, 0.6, 1.4, 1.65, z - 0.27, z + 0.27, '#20262b'), block(at, 0.7, 1.75, 1.95, z - 0.2, z + 0.2, WHITE), block(at, 0.5, 0.45, 0.9, z - 0.3, z + 0.3, '#e9eef0'),
      ...SIDES.flatMap((k) => [painted(new TorusGeometry(0.3, 0.025, 5, 12, Math.PI).rotateX(Math.PI).rotateY(Math.PI / 2).translate(at + k * 0.45, 0.85, z), '#15161a'), block(at + k * 0.44, 0.06, 0.9, 1.2, z + 0.18, z + 0.28, '#b3262a')]),
      // A bent blue rail that keeps cars away.
      painted(new TorusGeometry(0.42, 0.045, 6, 12, Math.PI).rotateX(-Math.PI / 2).rotateY(s > 0 ? -Math.PI / 2 : Math.PI / 2).translate(x + s * 1.85, 0.7, z), '#27367f'),
      ...SIDES.map((k) => rod(x + s * 1.85, z + k * 0.42, 0.1, 0.72, 0.045, '#27367f')),
    ];
  });
  const solid = [
    block(0, length, 0, low, 0, 0.2, '#cbc4b2'), block(-half + 3.4, 6.8, 0, low - 0.5, 0.2, 0.26, MARBLE), block(-half + 3.4, 6.8, 3.4, low - 0.3, 0.26, 0.32, '#d8d3c4'),
    plate(-half, half + 1, 0, low, high, BLUE), plate(-half, half + 1, 0.05, low + 0.25, low + 0.45, YELLOW),
    // The column in stripes of marble, with a yellow board on each side.
    block(x, 0.6, 0, low, z - 0.3, z + 0.3, '#4a4d52'), ...[-0.18, 0, 0.18].map((k) => block(x + k, 0.06, 0, low, z - 0.32, z + 0.32, '#d5d6d3')),
    ...SIDES.map((s) => block(x + s * 0.95, 0.95, 2.75, 3.85, z - 0.03, z + 0.03, YELLOW)), ...SIDES.map((s) => block(x + s * 0.95, 0.95, 2.75, 2.85, z - 0.035, z + 0.035, BLUE)),
    block(x, 2.9, 0, 0.2, z - 0.5, z + 0.5, '#9d9a92'), ...SIDES.map((s) => rod(x + s * 1.45, z, 0, 0.2, 0.5, '#9d9a92')), ...pumps,
    // Doors, and bars over the back door on the right.
    block(-0.9, 1.15, 0, 2.5, 0.26, 0.34, '#6b5a3c'), block(3.5, 1.5, 0, 2.6, 0.2, 0.3, '#b9bab4'), block(3.5, 1.2, 0.2, 2.4, 0.3, 0.33, '#3a3f42'),
    ...[-0.4, -0.2, 0, 0.2, 0.4].map((k) => block(3.5 + k, 0.03, 0.2, 2.4, 0.33, 0.36, '#c9cac4')),
    // The price sign, without prices.
    block(PRICES.x, 0.3, 0, 0.9, PRICES.z - 0.5, PRICES.z + 0.5, BLUE), block(PRICES.x, 0.24, 0.9, 3.4, PRICES.z - 0.48, PRICES.z + 0.48, YELLOW),
    // Fire extinguishers, and blue cans by the door.
    ...[-4.7, -3.6, 2.4].flatMap((k) => [rod(k, 0.5, 0, 0.6, 0.11, '#b8201f'), rod(k, 0.5, 0.6, 0.72, 0.04, '#17181a')]), rod(4.5, 0.6, 0, 1.3, 0.2, '#b8201f'),
    ...[0, 1, 2].flatMap((i) => [0, 1].map((k) => block(-1.95 + i * 0.32 - 0.1, 0.28, k * 0.36, k * 0.36 + 0.34, 0.4, 0.65, '#2b63b0'))),
  ];
  // Lit shop windows with goods on shelves.
  const windows = [[-3.7, 2, 1.1], [-1.95, 0.85, 0.5], [0.35, 1, 0.5]] as const;
  const shelves = windows.flatMap(([at, wide, bottom]) => [bottom + 0.1, bottom + 0.75, bottom + 1.4].filter((y) => y < 2.8).flatMap((y, row) => [
      block(at, wide, y - 0.06, y, 0.3, 0.36, STEEL),
      ...Array.from({ length: Math.floor(wide / 0.24) }, (_, i) => block(at - wide / 2 + 0.14 + i * 0.24, 0.16, y, y + 0.26 + ((i * 7 + row) % 3) * 0.07, 0.3, 0.38, GOODS[(i * 5 + row * 2) % GOODS.length]!)),
    ]));
  const glow = [
    ...windows.map(([at, wide, bottom]) => block(at, wide, bottom, 3.2, 0.26, 0.3, '#c9a860')), block(-0.9, 0.85, 0.3, 2.3, 0.34, 0.36, '#c9a860'),
    plate(-half + 0.1, half + 0.9, -0.1, low - 0.05, low, WHITE),
    block(PRICES.x, 0.26, 2.75, 3.38, PRICES.z - 0.46, PRICES.z + 0.46, WHITE),
  ];
  const screens = [0, 1, 2, 3].map((i) => block(PRICES.x, 0.28, 1 + i * 0.44, 1.32 + i * 0.44, PRICES.z - 0.12, PRICES.z + 0.4, '#1c2226'));
  return { solid: mergeGeometries([...solid, ...shelves, ...screens]), glow: mergeGeometries(glow) };
}

const paint = grimy(surfaceOf({ vertexColors: true }));
const lit = surfaceOf({ roughness: 0.35, sheen: 0.6, vertexColors: true, emissive: '#fff0cf', emissiveIntensity: 0 });

/** The Misr gas station: a round blue roof over two pumps, and its small shop. */
export function Fuel({ area }: { area: Area }) {
  const place = useMemo(() => {
    const front = fuelFront(area);
    return front && { ...front, ...model(front.length) };
  }, [area]);
  useFrame(() => {
    lit.emissiveIntensity = night.value * 0.45;
  });
  if (!place) return null;
  return (
    <group position={[place.at[0], 0, place.at[1]]} rotation-y={place.turn}>
      <mesh name="fuel" geometry={place.solid} material={paint} castShadow receiveShadow />
      <mesh geometry={place.glow} material={lit} receiveShadow />
      <Suspense fallback={null}>
        <NameText name="مصر" fontSize={0.95} color={YELLOW} position={[-2.4, 5, CANOPY.out + 0.07]} />
        <NameText name="MISR" fontSize={0.8} color={YELLOW} position={[0.6, 5, CANOPY.out + 0.07]} />
        <NameText name="بنزين" fontSize={0.34} color={BLUE} position={[ISLAND.x - 0.95, 3.4, ISLAND.z + 0.04]} />
        <NameText name="بنزين" fontSize={0.34} color={BLUE} position={[ISLAND.x + 0.95, 3.4, ISLAND.z + 0.04]} />
      </Suspense>
    </group>
  );
}
