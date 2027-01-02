import { useFrame } from '@react-three/fiber';
import { Suspense, useMemo } from 'react';
import { type BufferGeometry, CylinderGeometry, DoubleSide } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Area } from '../shared/schema.ts';
import { block } from './geometry/arches.ts';
import { painted } from './geometry/painted.ts';
import { grimy } from './grime.ts';
import { NameText } from './NameText.tsx';
import { night } from './night.ts';
import { RIO, RIO_WALL, rioFront, SHOP } from './rioPlace.ts';
import { surfaceOf } from './materials.ts';

// Read from the photos listed in docs/reference/buildings.md. Heights are estimates. Everything is placed by its
// angle around the curved front: y is up and z is out of the wall.
const SIDES = [-1, 1];
const [STONE, PALE, GRANITE, GLASS, RUST] = ['#d3cab6', '#e2dac8', '#5c3733', '#3b4348', '#7a452c'];
/** Plain colored sheets. The real film posters stay out of the app. */
const POSTER = ['#8a7430', '#a89040', '#7d5a2c', '#a33a30', '#5a4a34'];
const RED = '#b5322c';

/**
 * The grey shop to the right of the entrance, in street photos 16 and 17: two metal doors, one half open, under a wide roof edge.
 * The map has less room there, so its front is narrower than the real one.
 */
function shop(around: (t: number, pieces: BufferGeometry[]) => BufferGeometry[], radius: number, angle: number) {
  const [PANEL, LIGHT, DOOR, RIB, SLAB, PANE, GOLD] = ['#6f7275', '#a9abab', '#84868a', '#6a6c71', '#8d9092', '#3c4347', '#b98a3a'];
  const { from, side: SIDE } = SHOP;
  /** A strip along the curve, in flat pieces that have an underside too. */
  const strip = (low: number, high: number, back: number, front: number, hex: string, start = from) => {
    const step = (angle - start) / 4;
    return Array.from({ length: 4 }, (_, i) => around(start + (i + 0.5) * step, [block(0, (radius + front) * step + 0.02, low, high, back, front, hex)])).flat();
  };
  /** The same on the straight wall around the corner, from its front end. */
  const half = Math.sin(angle) * radius;
  const end = (Math.cos(angle) - 1) * radius;
  const side = (pieces: BufferGeometry[]) => pieces.map((p) => p.rotateY(Math.PI / 2).translate(half, 0, end - SIDE / 2));
  /** Fills the corner between the two, as far out as the strips on both sides. */
  const turnStep = (Math.PI / 2 - angle) / 3;
  const corner = (low: number, high: number, out: number, hex: string) => [0.5, 1.5, 2.5].map((i) =>
    block(0, 2 * out * Math.tan(turnStep / 2) + 0.02, low, high, 0, out, hex).rotateY(angle + i * turnStep).translate(half, 0, end));
  const wide = (angle - from) * radius;
  // The right one is wider, as in the photo.
  const [door, other] = [(wide - 0.34) * 0.45, (wide - 0.34) * 0.55];
  /** Where something is across the front, from its left end. */
  const at = (x: number) => from + x / radius;
  const [left, right] = [at(0.17 + door / 2), at(0.17 + door + other / 2)];
  const ribs = (across: number, low: number, high: number) => Array.from({ length: Math.round((high - low) / 0.17) }, (_, i) => block(0, across - 0.06, low + i * 0.17, low + i * 0.17 + 0.05, 0.2, 0.24, RIB));
  const solid = [
    ...strip(0, 2.75, 0, 0.1, PANEL), ...strip(2.75, 4.4, 0, 0.22, PANEL), ...strip(0, 0.24, 0, 0.5, '#2b2c2e'),
    // The doors. Behind the left one it is dark, with lit shelves.
    ...around(left, [block(0, door, 0.24, 1.75, 0.05, 0.12, '#15130f'), block(0, door - 0.04, 1.72, 2.75, 0.1, 0.2, DOOR), ...ribs(door, 1.72, 2.75)]),
    ...around(right, [block(0, other - 0.04, 0.24, 2.75, 0.1, 0.2, DOOR), ...ribs(other, 0.24, 2.75)]),
    ...around(at(0.17 + door), [block(0, 0.07, 0.24, 2.75, 0.1, 0.27, '#5b3a30')]),
    ...[0.08, wide - 0.08].flatMap((x) => around(at(x), [block(0, 0.17, 0.24, 2.75, 0.1, 0.3, LIGHT)])),
    // A plain grey band, a pale metal edge, and a dusty window over it.
    ...strip(2.75, 3.16, 0, 0.3, PANEL), ...strip(3.16, 3.28, 0, 0.46, LIGHT), ...strip(3.38, 4.28, 0, 0.26, PANE), ...[0.1, wide - 0.1].flatMap((x) => around(at(x), [block(0, 0.24, 3.28, 4.4, 0, 0.32, LIGHT)])),
    // The wide roof edge. It starts where the canopy ends.
    ...strip(4.4, 4.64, 0, 1.25, SLAB, 0.7), ...strip(4.64, 4.7, 0, 1.3, '#55585b', 0.7),
    ...corner(0, 4.4, 0.32, PANEL), ...corner(0, 0.24, 0.46, '#2b2c2e'), ...corner(2.75, 3.28, 0.48, LIGHT), ...corner(4.4, 4.64, 1.25, SLAB), ...corner(4.64, 4.7, 1.3, '#55585b'),
    ...side([
      block(0, SIDE, 0, 4.4, 0, 0.32, PANEL), block(0, SIDE, 0, 0.24, 0, 0.44, '#2b2c2e'), block(0, SIDE, 2.75, 3.28, 0, 0.5, LIGHT),
      block(0, SIDE, 4.4, 4.64, 0, 1.25, SLAB), block(0, SIDE, 4.64, 4.7, 0, 1.3, '#55585b'),
      ...[-2.1, 0, 2.1].flatMap((x) => [block(x, 1.5, 0.3, 2.8, 0.3, 0.35, '#5c5f62'), block(x, 1.6, 3.38, 4.28, 0.3, 0.35, PANE)]),
      ...[-3.1, -1.05, 1.05, 3.1].map((x) => block(x, 0.2, 0.14, 4.4, 0.3, 0.4, '#b3b1ab')),
    ]),
  ];
  // Goods on lit shelves, each a little different.
  const glow = around(left, Array.from({ length: 24 }, (_, i) => {
    const [row, col] = [Math.floor(i / 4), i % 4];
    const low = 0.34 + row * 0.23;
    return block(door * (col * 0.11 - 0.42), door * 0.085, low, low + 0.09 + ((i * 7) % 4) * 0.02, 0.12, 0.15, [GOLD, '#8f6426', '#6f4a1c', '#a5702e', '#7d3f22'][(i * 3) % 5]!);
  }));
  return { solid, glow };
}

function model(radius: number, angle: number) {
  /** Turns pieces to their place on the curve. */
  const around = (t: number, pieces: BufferGeometry[]) => pieces.map((p) => p.translate(0, 0, radius).rotateY(t).translate(0, 0, -radius));
  /** A band that follows the curve between two angles, standing out from the wall. */
  const band = (from: number, to: number, low: number, high: number, out: number, hex: string) =>
    painted(new CylinderGeometry(radius + out, radius + out, high - low, 24, 1, false, from, to - from).translate(0, (low + high) / 2, -radius), hex);
  const window = (low: number, high: number, wide: number) => [
    block(0, wide + 0.3, low - 0.15, high + 0.2, -0.3, 0.08, PALE), block(0, wide, low, high, -0.3, 0.12, GLASS),
    ...[-0.25, 0, 0.25].map((k) => block(k * wide, 0.06, low, high, 0.1, 0.16, '#c9c1b0')), block(0, wide, high - 0.75, high - 0.68, 0.1, 0.16, '#c9c1b0'),
  ];
  const door = 0.62;
  const grey = shop(around, radius, angle);
  const solid = [
    // The top rises in two steps, and the heavy edge below it stops in the middle.
    band(-angle, angle, RIO_WALL, RIO_WALL + 0.7, 0.04, STONE), band(-0.62, 0.62, RIO_WALL + 0.7, RIO_WALL + 2, 0.04, STONE), band(-0.42, 0.42, RIO_WALL + 2, RIO_WALL + 2.9, 0.04, STONE),
    block(0, 0.4, RIO_WALL - 0.2, RIO_WALL + 1.7, -0.3, 0.16, RUST),
    ...SIDES.flatMap((s) => {
      const [from, to] = s > 0 ? [0.5, angle] : [-angle, -0.5];
      return [
        band(from, to, 14.7, 15, 0.35, PALE), band(from, to, 15, 15.5, 0.75, STONE), band(from, to, 15.5, 15.75, 0.95, PALE),
        ...Array.from({ length: 7 }, (_, i) => around(s * (0.53 + i * 0.065), [block(0, 0.22, 14.75, 15.05, 0.3, 0.7, PALE)])).flat(),
        // A stone railing over the shops beside the entrance.
        band(from + (s > 0 ? 0.16 : 0), to - (s < 0 ? 0.16 : 0), 5.4, 5.6, 0.5, PALE), band(from + (s > 0 ? 0.16 : 0), to - (s < 0 ? 0.16 : 0), 5.6, 6.3, 0.36, STONE),
        ...around(s * 0.73, [
          ...window(10.6, 12.7, 1.3), block(0, 1.9, 9.6, 10.5, 0, 0.85, STONE), block(0, 1.5, 9.2, 9.6, 0, 0.6, PALE), block(0, 2, 10.45, 10.6, 0, 0.92, PALE),
          ...window(6.7, 8.4, 1.3),
        ]),
        ...around(s * 0.4, [-0.25, 0, 0.25].map((x) => block(x, 0.2, 5.6, 14.6, 0, 0.26, x ? STONE : PALE))),
        ...around(s * 0.17, [-0.14, 0.14].map((x) => block(x, 0.22, 5.6, 15.1, 0, 0.34, x > 0 ? PALE : STONE))),
        // Old light boxes on iron arms.
        ...around(s * 0.93, [
          block(0, 0.08, 7.6, 12.6, 0.15, 0.22, '#3b3331'), ...[8, 9.7, 11.4].flatMap((y) => [block(0, 0.06, y, y + 0.06, 0, 1.9, '#3b3331'), block(0, 0.3, y - 0.45, y + 0.95, 0.5, 1.9, '#4a3a32')]),
        ]),
      ];
    }),
    // Three tall windows with iron balconies.
    ...[-0.29, 0, 0.29].flatMap((t) => around(t, [
      ...window(10.4, 13.2, t ? 1 : 1.25), block(0, 1.35, 8.9, 9.9, 0, 0.06, '#c8bea8'), block(0, 1.6, 13.5, 14.1, 0, 0.1, PALE),
      block(0, t ? 1.4 : 1.7, 10.1, 10.28, 0, 0.75, PALE), block(0, 1.2, 9.85, 10.1, 0, 0.5, STONE),
      block(0, t ? 1.4 : 1.7, 11.2, 11.26, 0.7, 0.75, '#1f2122'),
      ...Array.from({ length: 9 }, (_, i) => block((i - 4) * (t ? 0.17 : 0.2), 0.035, 10.28, 11.2, 0.71, 0.74, '#1f2122')),
      ...SIDES.map((s) => block(s * (t ? 0.69 : 0.84), 0.035, 11.2, 11.26, 0, 0.74, '#1f2122')),
    ])),
    // The film board: plain sheets on a frame.
    block(0, 6.6, 6.05, 8.75, 0.75, 0.9, '#3a332e'), ...POSTER.map((hex, i) => block((i - 2) * 1.28, 1.28, 6.15, 8.65, 0.9, 0.93, hex)),
    // The canopy, with a row of roof tiles along its edge.
    band(-door - 0.06, door + 0.06, 4.75, 5.5, 1.9, STONE), band(-door - 0.08, door + 0.08, 5.5, 5.64, 2, '#84553f'), band(-door - 0.04, door + 0.04, 4.65, 4.75, 1.7, PALE),
    // Brown granite around the dark way in, and steps.
    band(-door, door, 0, 4.7, 0.14, GRANITE), ...SIDES.map((s) => around(s * 0.45, [block(0, 0.9, 0, 3.5, 0, 0.36, '#6b423c')])).flat(),
    block(0, 4.3, 0, 3.5, -0.6, 0.2, '#141113'), block(0, 0.12, 0, 3.5, 0.1, 0.26, '#8d8a86'), ...SIDES.map((s) => block(s * 1.6, 0.9, 0.7, 2.6, 0.1, 0.24, '#2d3438')),
    ...[0, 1, 2].map((i) => block(0, 4.3, 0, 0.16 * (i + 1), 0.1, 0.95 - i * 0.28, '#7a5c55')),
    ...grey.solid,
  ];
  const glow = [
    ...Array.from({ length: 9 }, (_, i) => around((i - 4) * 0.13, [block(0, 0.12, 4.6, 4.66, 1.05, 1.17, '#ffe9b8')])).flat(),
    ...SIDES.flatMap((s) => around(s * 0.93, [8, 9.7, 11.4].map((y) => block(0, 0.34, y - 0.35, y + 0.85, 0.6, 1.8, RUST)))),
    ...grey.glow,
  ];
  return { solid: mergeGeometries(solid), glow: mergeGeometries(glow) };
}

// The curved bands are open at their ends, so both sides are drawn.
const stone = grimy(surfaceOf({ vertexColors: true, side: DoubleSide }));
const lit = surfaceOf({ roughness: 0.35, sheen: 0.6, vertexColors: true, emissive: '#d9862e', emissiveIntensity: 0 });

/** Cinema Rio's round front on Al Horeya Road. */
export function Rio({ area }: { area: Area }) {
  const place = useMemo(() => {
    const plot = area.buildings.find((b) => b.id === RIO);
    if (!plot) return null;
    const front = rioFront(plot);
    return { ...front, ...model(front.radius, front.angle) };
  }, [area]);
  useFrame(() => {
    lit.emissiveIntensity = night.value;
  });
  if (!place) return null;
  const { at, turn, radius, solid, glow } = place;
  return (
    <group position={[at[0], 0, at[1]]} rotation-y={turn}>
      <mesh name="rio" geometry={solid} material={stone} castShadow receiveShadow />
      <mesh geometry={glow} material={lit} />
      <Suspense fallback={null}>
        {([['Cinema RIO', -0.22], ['سينما ريو', 0.22]] as const).map(([name, t]) => (
          <group key={name} position={[0, 0, -radius]} rotation-y={t}>
            <NameText name={name} fontSize={0.62} maxWidth={2.4} color={RED} position={[0, 3.9, radius + 0.2]} />
          </group>
        ))}
      </Suspense>
    </group>
  );
}
