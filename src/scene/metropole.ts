import { type BufferGeometry, CylinderGeometry, ExtrudeGeometry, Shape, ShapeGeometry, TorusGeometry } from 'three';
import type { Area } from '../shared/schema.ts';
import { arch, block, rim } from './geometry/arches.ts';
import { painted } from './geometry/painted.ts';
import { bayCount } from './kit/layout.ts';
import { ARCHES, ENTRANCE, metropoleWalls } from './metropolePlace.ts';
import type { Wall } from './walls.ts';

// Read from the 2024 photo of Le Metropole and street photos 4 and 5, see docs/reference/buildings.md. Sizes are estimates.
const [IRON, CREAM, GLASS, WOOD, WHITE, CURTAIN] = ['#26282a', '#e9dcbc', '#2f383d', '#2e211b', '#ece8dd', '#7f786a'];
const SIDES = [-1, 1];

const CANOPY = { wide: 2.7, deep: 2, up: 3.66 };
const PIECES = 18;
/** Meters from the middle of the corner back to the walls beside it, at the ends of the canopy. */
const BEHIND = 0.74;

/** The iron canopy over the corner: a half-round plate with a low railing around it, on two brackets. */
function canopy(): BufferGeometry[] {
  const { wide, deep, up } = CANOPY;
  const plate = painted(new CylinderGeometry(1, 1, 0.08, 28, 1, false, -Math.PI / 2, Math.PI).scale(wide, 1, deep).translate(0, up, 0), IRON);
  const rail = Array.from({ length: PIECES }, (_, i) => {
    const [from, to] = [i, i + 1].map((k) => (k / PIECES - 0.5) * Math.PI).map((t) => [Math.sin(t) * wide, Math.cos(t) * deep] as const);
    const [x, z] = [(from![0] + to![0]) / 2, (from![1] + to![1]) / 2];
    const [dx, dz] = [to![0] - from![0], to![1] - from![1]];
    const long = Math.hypot(dx, dz);
    const pieces = [
      block(0, long + 0.02, 0, 0.05, -0.02, 0.02, IRON), block(0, long + 0.02, 0.3, 0.35, -0.02, 0.02, IRON),
      ...[-0.25, 0.25].map((k) => block(k * long, 0.025, 0.05, 0.3, -0.012, 0.012, IRON)),
      painted(new TorusGeometry(0.075, 0.014, 4, 8).translate(0, 0.175, 0), IRON),
    ];
    return pieces.map((g) => g.rotateY(-Math.atan2(dz, dx)).translate(x, up + 0.04, z));
  }).flat();
  const brackets = SIDES.flatMap((s) => [
    block(0, 0.06, 2, up, 0.16, 0.22, IRON), block(0, 0.06, up - 0.12, up - 0.05, 0.16, deep * 0.8, IRON),
    block(0, 0.05, -0.9, 0.9, -0.025, 0.025, IRON).rotateX(0.72).translate(0, 2.95, 0.82),
    ...[[2.95, 0.42, 0.18], [3.35, 0.62, 0.2], [3.42, 1.08, 0.13]].map(([y, z, r]) => painted(new TorusGeometry(r, 0.022, 5, 12).rotateY(Math.PI / 2).translate(0, y!, z!), IRON)),
  ].map((g) => g.translate(s * 1.25, 0, 0)));
  // The wall curves away from its straight back edge, so plate and railing go on until they meet it.
  const ends = [
    block(0, wide * 2, up - 0.04, up + 0.04, -BEHIND, 0, IRON),
    ...SIDES.flatMap((s) => [0.04, 0.34].map((y) => block(s * wide, 0.04, up + y, up + y + 0.05, -BEHIND, 0, IRON))),
  ];
  return [plate, ...ends, ...rail, ...brackets];
}

/** Across half a window, and where its round top starts and ends. Most windows have a sill, and the one beside the entrance reaches the ground. */
const WINDOW = { half: 1.1, frame: 0.2, sill: 1.25, spring: 2.5, top: 3.6 };
const FOOT = 0.7;

/** A curtain that hangs from the top and is drawn to one side. */
function curtain(s: number, low: number): BufferGeometry {
  const { half, spring, top } = WINDOW;
  const shape = new Shape();
  shape.moveTo(0, top - 0.12);
  shape.quadraticCurveTo(s * 0.25, spring - 0.35, s * (half - 0.06), low + 0.55);
  shape.lineTo(s * (half - 0.06), spring);
  shape.quadraticCurveTo(s * (half - 0.12), top - 0.32, 0, top - 0.12);
  // Both sides, because one of the two is drawn the other way around.
  const flat = new ShapeGeometry(shape, 10);
  return painted((s > 0 ? flat.scale(-1, 1, 1).rotateY(Math.PI) : flat).translate(0, 0, 0.045), CURTAIN);
}

/** A tall window with a round top in a cream frame, with an iron grille in the round part. */
function arched(ground: boolean): BufferGeometry[] {
  const { half, frame, spring, top } = WINDOW;
  const low = ground ? 0.12 : WINDOW.sill;
  // Where there is no sill, the glass stands in front of the building's stone base.
  const out = ground ? 0.12 : 0;
  return [
    painted(new ExtrudeGeometry(rim(half + frame, low, spring, top + frame, frame), { depth: 0.16 + out, bevelEnabled: false, curveSegments: 14 }), CREAM),
    ...[
      painted(new ShapeGeometry(arch(half, low, spring, top), 14).translate(0, 0, 0.03), GLASS),
      ...SIDES.map((s) => curtain(s, low)),
      block(0, half * 2, spring - 0.03, spring + 0.03, 0.05, 0.09, IRON), painted(new TorusGeometry(0.3, 0.022, 4, 20).scale(0.85, 1.25, 1).translate(0, spring + 0.48, 0.07), IRON),
      ...[0.1, 0.2].map((r) => painted(new TorusGeometry(r, 0.014, 4, 12).translate(0, spring + 0.48, 0.07), IRON)),
      ...SIDES.map((s) => painted(new TorusGeometry(0.55, 0.02, 4, 10, 1.3).rotateZ(s > 0 ? 0.3 : Math.PI - 1.6).translate(s * 0.35, spring + 0.02, 0.07), IRON)),
      ...(ground ? SIDES.map((s) => block(s * 0.5, 0.06, low, spring, 0.05, 0.09, WOOD)) : []),
    ].map((g) => g.translate(0, 0, out)),
    ...(ground ? [block(0, half * 2, 0, low, 0, 0.2, CREAM)] : [
      block(0, (half + frame) * 2 + 0.1, low - 0.1, low, 0, 0.24, CREAM), block(0, (half + frame) * 2 + 0.1, FOOT + 0.02, FOOT + 0.1, 0, 0.1, CREAM),
    ]),
  ];
}
/** The wall between two openings: pale joints between blocks of pink plaster. */
const pier = (wide: number): BufferGeometry[] => Array.from({ length: 6 }, (_, i) => block(0, wide, 1.12 + i * 0.46, 1.16 + i * 0.46, 0, 0.035, CREAM));

/**
 * The hotel's way in, right beside the last arched window: a wide dark opening in a cream wall, under a white box. The name on the box
 * is half hidden in the photo. What the door itself looks like is a guess.
 */
function entrance(wide: number): BufferGeometry[] {
  const door = 3.6;
  // The window is on the right as you look at it.
  const middle = wide / 2 - door / 2 - 0.05;
  return [
    block(0, wide, 2.7, 3.92, 0, 1.15, WHITE), block(0, wide + 0.04, 3.86, 3.96, 0, 1.19, '#c9c4b6'),
    block(0, wide, 0, 2.7, 0, 0.1, CREAM), block(middle, door, 0.1, 2.5, 0, 0.14, GLASS),
    ...[-0.5, -0.17, 0.17, 0.5].map((t) => block(middle + t * (door - 0.09), 0.09, 0.1, 2.5, 0.08, 0.2, WOOD)),
    block(middle, door, 2.45, 2.62, 0, 0.22, WOOD), block(middle, door, 0, 0.14, 0, 0.5, '#b9b2a2'),
  ];
}

/** What stands out from Le Metropole's ground floor, in its place on the map. */
export function metropoleModel(buildings: Area['buildings']): BufferGeometry[] {
  const walls = metropoleWalls(buildings);
  if (!walls) return [];
  const { corner, saad } = walls;
  const put = (wall: Wall, along: number, pieces: BufferGeometry[]) =>
    pieces.map((g) => g.rotateY(wall.turn).translate(wall.a[0] + wall.dir[0] * along, 0, wall.a[1] + wall.dir[1] * along));
  const each = saad.length / bayCount(saad.length);
  const reach = WINDOW.half + WINDOW.frame;
  const middles = ARCHES.map((bay) => (bay + 0.5) * each);
  const start = middles.at(-1)! + reach;
  return [
    ...put(corner, corner.length / 2, canopy()), ...middles.flatMap((along, i) => put(saad, along, arched(i === middles.length - 1))),
    ...middles.slice(1).flatMap((along) => put(saad, along - each / 2, pier(each - reach * 2))),
    ...put(saad, start + ENTRANCE / 2, entrance(ENTRANCE)),
  ];
}
