import { useMemo } from 'react';
import {
  BoxGeometry, type BufferGeometry, CylinderGeometry, ExtrudeGeometry, Shape, SphereGeometry, TorusGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Area } from '../shared/schema.ts';
import { FEITER, feiterFront, LOW } from './feiterPlace.ts';
import { painted } from './geometry/painted.ts';
import { grimy } from './grime.ts';
import { surfaceOf } from './materials.ts';

// Read from the photos listed in docs/reference/buildings.md. x is along the street from the middle
// of the front, to the east, y is up and z is out of the wall.
const [SAND, DARK, TILE, WHITE, PINK] = ['#c79f6c', '#9b7448', '#8a5a3c', '#e4dccb', '#dcb394'];

const box = (x: number, y: number, z: number, wide: number, high: number, deep: number, hex: string) =>
  painted(new BoxGeometry(wide, high, deep).translate(x, y, z), hex);
const drum = (x: number, z: number, low: number, high: number, below: number, above: number, hex: string, sides = 18) =>
  painted(new CylinderGeometry(above, below, high - low, sides).translate(x, (low + high) / 2, z), hex);

/** A round tower on a corner: a carved shaft, a cup, and a wide bowl on a thin neck. */
function tower(x: number, z: number, top: number): BufferGeometry[] {
  return [
    drum(x, z, 4, top - 1.5, 0.85, 0.72, SAND, 14),
    ...Array.from({ length: 12 }, (_, i) => {
      const t = (i * Math.PI) / 6;
      return painted(new BoxGeometry(0.14, top - 6, 0.14).translate(x + Math.sin(t) * 0.82, (top + 2.6) / 2, z + Math.cos(t) * 0.82), DARK);
    }),
    drum(x, z, top - 1.7, top - 1.4, 0.95, 0.95, SAND), drum(x, z, top - 1.4, top, 0.8, 1.65, DARK), drum(x, z, top, top + 0.22, 1.8, 1.7, TILE),
    drum(x, z, top + 0.2, top + 1.7, 0.5, 0.42, SAND, 10), drum(x, z, top + 1.6, top + 2.2, 0.5, 1.75, DARK), drum(x, z, top + 2.2, top + 2.42, 1.9, 1.75, TILE),
  ];
}

/** A stone crown on the edge of the roof, with the two round letters on it. */
const crown = (x: number, y: number, z: number, turn: number) => [
  painted(new SphereGeometry(1, 16, 10).scale(1.15, 0.72, 0.35).translate(0, 0.85, 0), PINK),
  ...[-0.42, 0.42].map((s) => painted(new TorusGeometry(0.3, 0.07, 6, 16).translate(s, 0.85, 0.34), WHITE)),
  painted(new BoxGeometry(1.7, 0.3, 0.6).translate(0, 0.15, 0), PINK),
  painted(new SphereGeometry(0.2, 8, 6).translate(0, 1.72, 0), PINK), painted(new BoxGeometry(0.12, 0.5, 0.12).translate(0, 1.95, 0), PINK),
].map((s) => s.rotateY(turn).translate(x, y, z));

/** The white top of the low row: it hangs in waves between knobs, with a lotus in the middle. */
function wave(from: number, to: number, low: number): BufferGeometry[] {
  const [middle, half] = [(from + to) / 2, (to - from) / 2];
  const height = (x: number) => 0.45 + 1.15 * (1 - Math.abs(x - middle) / half) + 0.28 * Math.abs(Math.cos(((x - middle) / half) * Math.PI * 1.5));
  const shape = new Shape();
  shape.moveTo(from, low);
  for (let i = 0; i <= 48; i++) shape.lineTo(from + ((to - from) * i) / 48, low + height(from + ((to - from) * i) / 48));
  shape.lineTo(to, low);
  const petal = (tilt: number, size: number) =>
    painted(new SphereGeometry(1, 12, 10).scale(0.32 * size, 0.75 * size, 0.18).translate(0, 0.6 * size, 0).rotateZ(tilt).translate(middle, low + 1.7, 0.3), WHITE);
  return [
    painted(new ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false }).translate(0, 0, 0.1), WHITE),
    ...[from + 0.4, to - 0.4].map((x) => painted(new CylinderGeometry(0.5, 0.5, 0.36, 18).rotateX(Math.PI / 2).translate(x, low + 0.75, 0.28), WHITE)),
    petal(0, 1), petal(0.75, 0.9), petal(-0.75, 0.9),
  ];
}

/** Cream metal doors in round-topped frames, between white columns on red stone feet. */
function doors(from: number, to: number, count: number, high: number): BufferGeometry[] {
  const each = (to - from) / count;
  return [
    ...Array.from({ length: count + 1 }, (_, i) => from + i * each).flatMap((x) => [drum(x, 0.3, 0.7, high, 0.16, 0.13, WHITE, 10), box(x, 0.35, 0.3, 0.44, 0.7, 0.44, '#8d5a55')]),
    ...Array.from({ length: count }, (_, i) => from + (i + 0.5) * each).flatMap((x) => [
      box(x, high / 2 + 0.05, 0.16, each - 0.2, high - 0.1, 0.14, '#d9cfb6'),
      ...Array.from({ length: Math.floor(high / 0.22) }, (_, k) => box(x, 0.2 + k * 0.22, 0.24, each - 0.5, 0.025, 0.02, '#a99e84')),
      painted(new TorusGeometry(each / 2 - 0.2, 0.09, 6, 16, Math.PI).scale(1, 0.55, 1).translate(x, high - each * 0.27, 0.28), WHITE),
    ]),
  ];
}

function model(length: number, height: number): BufferGeometry {
  const [west, east] = [-length / 2, length / 2];
  const split = west + length * LOW.share;
  const center = (split + east) / 2;
  const floor = height / 3;
  const arms = 11;
  return mergeGeometries([
    ...tower(split + 0.3, 0.1, height + 0.6), ...tower(east - 0.3, 0.1, height + 0.6),
    // A tile edge on small arms, and crowns above it.
    box(center, height + 0.32, 0.35, east - split - 1.6, 0.14, 1.1, TILE),
    ...Array.from({ length: arms }, (_, i) => box(split + 1.6 + (i * (east - split - 3.2)) / (arms - 1), height + 0.08, 0.3, 0.16, 0.36, 0.8, DARK)),
    ...crown(center, height + 0.35, 0.1, 0), ...crown(west + (split - west) / 2, height + 0.1, -LOW.deep + 0.1, 0),
    ...crown(split + 0.1, height + 0.1, -LOW.deep / 2, -Math.PI / 2),
    // Between the windows: a round flower, a dark lattice and a small fountain.
    painted(new CylinderGeometry(0.85, 0.85, 0.16, 24).rotateX(Math.PI / 2).translate(center, height - 1.2, 0.1), SAND),
    painted(new TorusGeometry(0.62, 0.08, 6, 24).translate(center, height - 1.2, 0.2), DARK),
    ...Array.from({ length: 10 }, (_, i) => painted(new BoxGeometry(0.1, 0.42, 0.06).translate(0, 0.3, 0).rotateZ((i * Math.PI) / 5).translate(center, height - 1.2, 0.2), DARK)),
    box(center, floor + 2.9, 0.08, 1.7, 4.4, 0.12, DARK),
    ...[-0.6, -0.2, 0.2, 0.6].map((x) => box(center + x, floor + 3.6, 0.17, 0.07, 2.7, 0.06, SAND)),
    ...Array.from({ length: 7 }, (_, i) => box(center, floor + 2.3 + i * 0.42, 0.17, 1.6, 0.07, 0.06, SAND)),
    drum(center, 0.4, floor + 1.1, floor + 1.5, 0.15, 0.5, SAND, 12), drum(center, 0.4, floor + 0.5, floor + 1.1, 0.2, 0.12, SAND, 8),
    // White stone over the shops, and white columns between them.
    box((split + east) / 2, floor + 0.2, 0.32, east - split + 0.5, 0.36, 0.6, WHITE),
    ...wave(west + 0.05, split - 0.75, LOW.high),
    ...doors(west + 0.25, split - 0.3, 4, LOW.high * 0.76), ...doors(split + 0.3, east - 0.25, 3, floor * 0.76),
  ].map((g) => (g.index ? g.toNonIndexed() : g)));
}

const stone = grimy(surfaceOf({ vertexColors: true }));

/** The towers, crowns and white shop front of the Mohammed Feiter Building. */
export function Feiter({ area }: { area: Area }) {
  const place = useMemo(() => {
    const building = area.buildings.find((b) => b.id === FEITER);
    if (!building) return null;
    const { a, dir, length, turn } = feiterFront(building);
    return { geometry: model(length, building.height), turn, at: [a[0] + (dir[0] * length) / 2, 0, a[1] + (dir[1] * length) / 2] as const };
  }, [area]);
  return place && <mesh name="feiter" geometry={place.geometry} material={stone} position={[...place.at]} rotation-y={place.turn} castShadow receiveShadow />;
}
