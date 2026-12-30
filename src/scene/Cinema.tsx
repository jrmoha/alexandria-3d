import { useFrame } from '@react-three/fiber';
import { Suspense, useMemo } from 'react';
import {
  BoxGeometry, type BufferGeometry, CapsuleGeometry, CylinderGeometry, SphereGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { BASE, CANOPY, DARWISH_TURN, darwishAt, FRONT, METRO, metroCorner } from './cinemaPlace.ts';
import { painted } from './geometry/painted.ts';
import { grimy } from './grime.ts';
import { NameText } from './NameText.tsx';
import { night } from './night.ts';
import { surfaceOf } from './materials.ts';

// Read from the photos listed in docs/reference/buildings.md. x is along the street from the corner,
// y is up and z is out of the wall.
const [CREAM, BLACK, MARBLE, BULBS, RED] = ['#eadfbe', '#17171a', '#6e3a34', '#ffe2a0', '#c3202b'];
/** Plain colored sheets. The real film posters stay out of the app. */
const POSTERS = ['#8a6a3a', '#2c2f38', '#9c2f2a', '#c9a24a', '#3d6f8f'];
const TOP = 15;
const BLADE = { x: 14.9, low: 6.5, high: 17, out: 1.9 } as const;

const box = (x: number, y: number, z: number, wide: number, high: number, deep: number, hex: string) =>
  painted(new BoxGeometry(wide, high, deep).translate(x, y, z), hex);
const post = (x: number, z: number, low: number, high: number, r: number, hex: string, sides = 16) =>
  painted(new CylinderGeometry(r, r, high - low, sides).translate(x, (low + high) / 2, z), hex);
const put = (shapes: BufferGeometry[], [x, z]: Pt, turn: number) => shapes.map((s) => s.rotateY(turn).translate(x, 0, z));

/** One straight piece of the canopy, with sheets between two rows of bulbs. */
function canopy(from: number, to: number) {
  const { low, high, out } = CANOPY;
  const [middle, wide] = [(from + to) / 2, to - from];
  const count = Math.max(1, Math.round(wide / 2.7));
  return {
    solid: [
      box(middle, (low + high) / 2, out / 2, wide, high - low, out, BLACK),
      ...Array.from({ length: count }, (_, i) => box(from + ((i + 0.5) * wide) / count, (low + high) / 2, out + 0.02, wide / count - 0.25, 1.75, 0.06, POSTERS[i % POSTERS.length]!)),
    ],
    glow: [low + 0.12, high - 0.12].map((y) => box(middle, y, out + 0.03, wide, 0.12, 0.08, BULBS)),
  };
}

function metro(building: Area['buildings'][number]) {
  const { corner, front, side } = metroCorner(building);
  const { low, high, out } = CANOPY;
  const [main, around] = [canopy(0, FRONT - 1), canopy(-Math.min(8, side.length), 0)];
  const solid = [
    ...main.solid,
    // The way in: dark doors under the canopy, with red marble beside them.
    box(FRONT / 2, low / 2, 0.12, FRONT, low, 0.24, MARBLE), box(6.4, low / 2 - 0.1, 0.22, 10.4, low - 0.2, 0.12, '#1d1716'),
    ...[1.6, 4, 6.4, 8.8, 11.2].map((x) => box(x, low / 2, 0.36, 0.22, low, 0.24, '#4a2723')),
    ...[2.8, 5.2, 7.6, 10].map((x) => box(x, 1.25, 0.32, 1.7, 2.3, 0.06, '#5b3a26')),
    // The tall front: a plain block, three thin columns, a curved pier, and a round roof over them.
    box(FRONT / 2, (high + TOP) / 2 - 1, -1.4, FRONT, TOP - high - 2, 2.8, CREAM),
    box(1.6, high + 3.2, 0.55, 3.2, 6.6, 1.1, CREAM),
    ...[4.1, 5.1, 6.1].map((x) => post(x, 1.1, high - 0.1, TOP + 0.9, 0.27, CREAM)),
    painted(new CylinderGeometry(1.5, 1.5, TOP - high, 20).translate(13.2, (TOP + high) / 2, -0.2), CREAM),
    painted(new CylinderGeometry(1, 1, 0.5, 32).scale(5.6, 1, 3).translate(8, TOP + 0.05, -0.8), CREAM),
    box(BLADE.x, (BLADE.low + BLADE.high) / 2, BLADE.out / 2, 0.42, BLADE.high - BLADE.low, BLADE.out, '#d8c58c'),
  ];
  const glow = [
    ...main.glow, box(8.2, (high + TOP) / 2, 0.06, 9, TOP - high, 0.12, CREAM),
    ...[0.08, BLADE.out - 0.08].map((z) => box(BLADE.x, (BLADE.low + BLADE.high) / 2, z, 0.5, BLADE.high - BLADE.low, 0.1, BULBS)),
  ];
  const joint = painted(new CylinderGeometry(out, out, high - low, 24).translate(corner[0], (low + high) / 2, corner[1]), BLACK);
  return {
    corner, turn: front.turn,
    solid: mergeGeometries([...put(solid, corner, front.turn), ...put(around.solid, corner, side.turn), joint]),
    glow: mergeGeometries([...put(glow, corner, front.turn), ...put(around.glow, corner, side.turn)]),
  };
}

/** Sayed Darwish on a chair with his oud, on a granite base. */
const darwish = (() => {
  const { half, high } = BASE;
  const [BRONZE, WOOD, GRANITE] = ['#7d5f34', '#a07a3c', '#6d4a40'];
  const y = high + 0.12;
  const limb = (r: number, long: number, x: number, up: number, z: number, tilt = 0, lean = 0) =>
    painted(new CapsuleGeometry(r, long, 4, 8).rotateX(tilt).rotateZ(lean).translate(x, y + up, z), BRONZE);
  return mergeGeometries([
    box(0, high / 2, 0, half * 2, high, half * 2, GRANITE), box(0, high + 0.06, 0, half * 1.7, 0.12, half * 1.7, '#83594c'),
    box(0, high * 0.5, half + 0.02, 0.95, 0.75, 0.05, '#ddd6c6'),
    box(0, y + 0.42, -0.35, 0.95, 0.85, 0.8, '#5f4526'),
    ...[-0.24, 0.24].flatMap((x) => [limb(0.17, 0.75, x, 0.98, 0.15, Math.PI / 2), limb(0.14, 0.7, x, 0.45, 0.62), box(x, y + 0.07, 0.74, 0.24, 0.14, 0.5, BRONZE)]),
    painted(new CapsuleGeometry(0.36, 0.62, 4, 12).scale(1.1, 1, 0.75).translate(0, y + 1.6, -0.3), BRONZE),
    limb(0.12, 0.5, -0.5, 1.72, -0.2, 0, -0.35), limb(0.12, 0.5, 0.5, 1.62, -0.15, -0.4, 0.25),
    limb(0.1, 0.45, -0.38, 1.42, 0.12, 0, 1.2), limb(0.1, 0.4, 0.55, 1.25, 0.15, 1.2),
    painted(new SphereGeometry(0.26, 14, 12).scale(0.88, 1.15, 1).translate(0, y + 2.55, -0.24), BRONZE),
    painted(new SphereGeometry(0.27, 12, 8, 0, Math.PI * 2, 0, 1.3).translate(0, y + 2.66, -0.28), '#5f4526'),
    painted(new SphereGeometry(0.42, 16, 12).scale(1.25, 0.85, 0.42).rotateZ(-0.25).translate(-0.2, y + 1.38, 0.3), WOOD),
    painted(new BoxGeometry(0.85, 0.1, 0.09).rotateZ(-0.25).translate(0.62, y + 1.17, 0.38), WOOD),
  ]);
})();

const solidMaterial = grimy(surfaceOf({ vertexColors: true }));
const glowMaterial = surfaceOf({ roughness: 0.35, sheen: 0.6, vertexColors: true, emissive: '#d99a2e', emissiveIntensity: 0 });

/** Metro Cinema on its corner, and the statue in front of the opera house. */
export function Cinema({ area }: { area: Area }) {
  const place = useMemo(() => {
    const building = area.buildings.find((b) => b.id === METRO);
    return building ? metro(building) : null;
  }, [area]);
  const statue = useMemo(() => darwishAt(area), [area]);
  useFrame(() => {
    glowMaterial.emissiveIntensity = night.value * 1.3;
  });
  return (
    <>
      {place && (
        <>
          <mesh name="metro" geometry={place.solid} material={solidMaterial} castShadow receiveShadow />
          <mesh geometry={place.glow} material={glowMaterial} receiveShadow />
          <group position={[place.corner[0], 0, place.corner[1]]} rotation-y={place.turn}>
            <Suspense fallback={null}>
              <NameText name="METRO" fontSize={1.1} color={RED} position={[12.6, CANOPY.high + 0.15, CANOPY.out - 0.2]} />
              <NameText name="مترو" fontSize={1.5} color={RED} position={[6, CANOPY.high + 0.3, CANOPY.out - 0.2]} />
              {[-1, 1].map((s) => (
                <group key={s} position={[BLADE.x + s * 0.23, (BLADE.low + BLADE.high) / 2, BLADE.out / 2]} rotation={[0, (s * Math.PI) / 2, 0]}>
                  <group rotation-z={-Math.PI / 2}>
                    <NameText name="سينما مترو" fontSize={1.5} maxWidth={9.4} color="#3a2c1c" position={[0, -0.4, 0]} />
                  </group>
                </group>
              ))}
            </Suspense>
          </group>
        </>
      )}
      {statue && <mesh name="darwish" geometry={darwish} material={solidMaterial} position={[statue[0], 0.1, statue[1]]} rotation-y={DARWISH_TURN} castShadow receiveShadow />}
    </>
  );
}
