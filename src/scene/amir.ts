import { type BufferGeometry, CylinderGeometry, TorusGeometry } from 'three';
import { BACK, BOARD, BOARD_GREEN, PALE, REACH, SOLID } from './amirPlace.ts';
import { block } from './geometry/arches.ts';
import { painted } from './geometry/painted.ts';

// Read from street photo 15, see docs/reference/buildings.md. Sizes are estimates, and the top is a guess.
const TOP = 16;
const [STONE, FOOT, CONCRETE, SHEET, GREY, DARK, FRAME, METAL] = ['#8f6d60', '#8a4a3a', '#98928a', '#40332d', '#56585a', '#232120', '#4a3a30', '#b9b6ae'];
/** Plain colored sheets. The real film posters stay out of the app. */
const POSTER = ['#6e3f3b', '#98896a', '#44586a', '#5f4c60', '#8f6340'];
const CANOPY = { left: -11, right: 9.9, low: 4.7, high: 5.7 };
/** The ground floor with the doors and posters reaches up to here. The piers stand on it. */
const CASE = 2.7;
const RIBS = 0.95;

/** A pier that gets narrower toward its foot. */
function pier(x: number): BufferGeometry {
  const shape = block(x, 2.2, CASE, CANOPY.low, -2.6, -0.5, GREY);
  const at = shape.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    if (at.getY(i) > CASE + 0.01) continue;
    at.setX(i, x + (at.getX(i) - x) * 0.66);
    at.setZ(i, at.getZ(i) > -1.5 ? -0.95 : -2.3);
  }
  shape.computeVertexNormals();
  return shape;
}
/** A flat oval under the ceiling. */
const oval = (x: number, z: number, wide: number, deep: number, drop: number, hex: string) =>
  painted(new CylinderGeometry(1, 0.92, drop, 24).scale(wide / 2, 1, deep / 2).translate(x, CANOPY.low - drop / 2, z), hex);
const porthole = (x: number, y: number) => [
  painted(new TorusGeometry(0.45, 0.09, 6, 20).translate(x, y, 0.02), '#a58a7a'),
  painted(new CylinderGeometry(0.42, 0.42, 0.06, 20).rotateX(Math.PI / 2).translate(x, y, 0), '#2b3035'),
];
/** Posters side by side in a wooden frame, on a face at `z`. */
const posters = (x: number, wide: number, count: number, z: number, first: number) => [
  block(x, wide, 0.55, 2.55, z - 0.05, z + 0.05, FRAME),
  ...Array.from({ length: count }, (_, i) => block(x + ((i + 0.5) / count - 0.5) * (wide - 0.1), (wide - 0.1) / count - 0.12, 0.7, 2.42, z, z + 0.08, POSTER[(i + first) % POSTER.length]!)),
];

/** The red base of a wall or a case. It stands out a little on every side, so it goes around the corners. */
const foot = ({ x, z }: (typeof SOLID)[number], high: number) => block((x[0] + x[1]) / 2, x[1] - x[0] + 0.1, 0, high, -BACK, z[1] + 0.05, FOOT);

/** Amir Cinema's front on Al Horeya Road: x to the right as you look at it, and z = 0 on the building line. */
export function amirModel(): BufferGeometry[] {
  const [tower, left, right, side] = SOLID;
  const wall = { from: tower.x[1], to: side.x[1] };
  const middle = (of: { x: readonly [number, number] }) => [(of.x[0] + of.x[1]) / 2, of.x[1] - of.x[0]] as const;
  const back = -BACK + 0.28;
  const [canopy, wide] = [(CANOPY.left + CANOPY.right) / 2, CANOPY.right - CANOPY.left];
  const ribs = Math.floor((wall.to - wall.from) / RIBS);
  const waves = Math.round(wide / 0.4);
  return [
    // The floor of the open space, and the stone tower with its round windows.
    block(0, 22.4, 0, 0.11, -BACK, 0.02, '#8c7a70'),
    block(...middle(tower), 0, TOP + 0.5, -BACK, 0, STONE), foot(tower, 0.9),
    ...[7.2, 10.6, 14].flatMap((y) => porthole(middle(tower)[0] + 0.5, y)),
    // The pale wall with its upright metal strips.
    block((wall.from + wall.to) / 2, wall.to - wall.from, CANOPY.high, TOP + 0.2, -BACK, back, PALE),
    ...Array.from({ length: ribs }, (_, i) => block(wall.from + (i + 0.6) * RIBS, 0.07, CANOPY.high, TOP + 0.2, back, back + 0.09, METAL)),
    // The board, on a box that stands out from the wall.
    block(BOARD.x, BOARD.wide, BOARD.low, BOARD.high, back, BOARD.z - 0.06, '#b5aa98'), block(BOARD.x, BOARD.wide, BOARD.low, BOARD.high, BOARD.z - 0.06, BOARD.z - 0.02, '#b23a50'),
    block(BOARD.x, BOARD.wide - 0.16, BOARD.low + 0.08, BOARD.high - 0.08, BOARD.z - 0.02, BOARD.z, BOARD_GREEN),
    // The canopy under a sheet of corrugated metal.
    block(canopy, wide, CANOPY.low, CANOPY.high, back, REACH - 0.1, CONCRETE),
    block(canopy, wide + 0.2, CANOPY.high, CANOPY.high + 0.05, back, REACH, SHEET),
    ...Array.from({ length: waves }, (_, i) => block(CANOPY.left + ((i + 0.5) * wide) / waves, 0.18, CANOPY.high + 0.05, CANOPY.high + 0.12, back, REACH, SHEET)),
    oval(-7.3, -0.5, 3, 1.5, 0.28, GREY), oval(-2.9, -0.9, 4.6, 1.7, 0.34, GREY), oval(2, -1.1, 4.4, 1.7, 0.34, GREY), oval(7.3, -0.6, 3, 1.6, 0.28, GREY),
    oval(-0.5, 0.2, 2.4, 0.5, 0.03, FRAME), oval(4.4, 0.2, 2.2, 0.5, 0.03, FRAME),
    // The dark space under it, with the two piers on their poster cases.
    block((wall.from + wall.to) / 2, wall.to - wall.from, 0, CANOPY.low, -BACK, back, DARK),
    ...[left, right].flatMap((of, i) => {
      const [x, across] = middle(of);
      return [pier(x), block(x, across, 0, CASE, -BACK, of.z[1], FRAME), foot(of, 0.45), ...posters(x, across - 0.1, 2, of.z[1], i * 2)];
    }),
    block(...middle(side), 0, CANOPY.low, -BACK, side.z[1], STONE), foot(side, 0.9), ...posters(middle(side)[0], 2.2, 2, side.z[1] + 0.06, 1),
    // Glass doors between two walls of posters.
    block(0.35, 9.3, CASE, CASE + 0.14, back, back + 0.2, FRAME),
    ...posters(-3.1, 2.1, 2, back, 3), ...posters(3.8, 2.1, 2, back, 0),
    ...[-1.5, -0.45, 0.6, 1.65].flatMap((x) => [block(x + 0.25, 0.98, 0.11, 2.6, back, back + 0.05, '#8d8a86'), block(x + 0.25, 0.84, 0.2, 2.5, back, back + 0.08, '#39434a')]),
  ];
}

/** How much of its lamps a point gets at night, from 0 to 1: the space under the canopy, where photo 15 shows bulbs. It fades toward the ground and the ceiling. */
export const amirLight = (x: number, y: number, z: number): number =>
  z < -0.4 && x > SOLID[0].x[1] - 0.01 && x < SOLID[3].x[0] - 0.1 && y < CANOPY.low - 0.4 ? 0.35 * Math.min(1, 0.15 + y / 2) : 0;
