import { BoxGeometry, BufferGeometry, CylinderGeometry, Float32BufferAttribute } from 'three';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { painted } from './geometry/painted.ts';
import { wallsOf } from './walls.ts';

/** The Chamber of Commerce: a stone temple front on the square. Its photo is in docs/reference/buildings.md. */
export const CHAMBER = 'way/1104033793';
const STONE = '#c9b386';
const SHADY = '#b39d72';
const FLUTES = 24;
/** Meters. The column stands on a square foot and carries a square plate. */
const SHAFT = { foot: 0.62, head: 0.52, groove: 0.07 };
const BASE = 0.75;
/** The side of the square foot. */
const FOOT = 1.6;
const CAPITAL = 1.5;

export type Column = { at: Pt; turn: number; tall: number };

/** Both columns, in front of the wall toward the square. */
export function chamberColumns(area: Area): Column[] {
  const building = area.buildings.find((b) => b.id === CHAMBER);
  if (!building) return [];
  const front = wallsOf(building, []).reduce((best, w) => (w.normal[0] > best.normal[0] ? w : best));
  return [-1, 1].map((side) => {
    const along = front.length * (0.5 + side * 0.16);
    return { at: [front.a[0] + front.dir[0] * along + front.normal[0] * 0.2, front.a[1] + front.dir[1] * along + front.normal[1] * 0.2], turn: front.turn, tall: building.height * 0.8 };
  });
}

/** Their square feet, for the player. */
export function chamberOutlines(area: Area): Pt[][] {
  return chamberColumns(area).map(({ at, turn }) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i = 0, j = 0]): Pt => [
    at[0] + (Math.cos(turn) * i + Math.sin(turn) * j) * FOOT / 2, at[1] + (-Math.sin(turn) * i + Math.cos(turn) * j) * FOOT / 2,
  ]));
}

/** A shaft with round grooves and a narrow ridge between two of them. */
function shaft(low: number, high: number): BufferGeometry {
  // Across one groove: how far around, and how deep.
  const groove = [[0, 0], [0.14, 0], [0.3, 0.7], [0.57, 1], [0.84, 0.7]] as const;
  const ring = Array.from({ length: FLUTES }, (_, k) => groove.map(([t, deep]) => ({ angle: ((k + t) / FLUTES) * Math.PI * 2, deep }))).flat();
  const point = (i: number, r: number, y: number) => {
    const { angle, deep } = ring[i % ring.length]!;
    const out = r - deep * SHAFT.groove;
    return [Math.sin(angle) * out, y, Math.cos(angle) * out];
  };
  const position = ring.flatMap((_, i) => {
    const [a, b] = [point(i, SHAFT.foot, low), point(i + 1, SHAFT.foot, low)];
    const [c, d] = [point(i, SHAFT.head, high), point(i + 1, SHAFT.head, high)];
    return [...a, ...b, ...d, ...a, ...d, ...c];
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  geometry.computeVertexNormals();
  // Less light reaches the bottom of a groove, so it also shows where the sun doesn't.
  const shape = painted(geometry, STONE);
  const color = shape.getAttribute('color');
  ring.forEach((_, i) => {
    const [a, b] = [ring[i]!.deep, ring[(i + 1) % ring.length]!.deep];
    for (const [k, deep] of [a, b, b, a, b, a].entries()) {
      const [n, light] = [i * 6 + k, 1 - 0.4 * deep];
      color.setXYZ(n, color.getX(n) * light, color.getY(n) * light, color.getZ(n) * light);
    }
  });
  return shape;
}

/** Dark ones stand between two others, so their flat ends never show. */
const drum = (r0: number, r1: number, low: number, high: number, hex = STONE) => painted(new CylinderGeometry(r1, r0, high - low, 24, 1, hex === SHADY).translate(0, (low + high) / 2, 0), hex);
const plate = (wide: number, low: number, high: number) => painted(new BoxGeometry(wide, high - low, wide).translate(0, (low + high) / 2, 0), STONE);

/** A carved leaf that stands against the bell and bends outward at its tip. */
function leaf(angle: number, r: number, low: number, tall: number, wide: number): BufferGeometry[] {
  const stem = new BoxGeometry(wide, tall * 0.75, 0.07).rotateX(0.1).translate(0, low + tall * 0.375, r + 0.04);
  const tip = new BoxGeometry(wide * 0.75, tall * 0.34, 0.08).rotateX(0.95).translate(0, low + tall * 0.83, r + 0.16);
  // Narrower toward the top, like a leaf.
  for (const [g, from, to] of [[stem, low, low + tall * 1.3], [tip, low + tall * 0.55, low + tall * 1.15]] as const) {
    const at = g.getAttribute('position');
    for (let i = 0; i < at.count; i++) at.setX(i, at.getX(i) * (1 - 0.55 * Math.min(1, Math.max(0, (at.getY(i) - from) / (to - from)))));
  }
  return [stem, tip].map((g) => painted(g.rotateY(angle), STONE));
}

/** One column around x = z = 0, standing on y = 0. */
export function chamberColumn(tall: number): BufferGeometry[] {
  const top = tall - CAPITAL;
  const around = (count: number, shift: number) => Array.from({ length: count }, (_, i) => ((i + shift) / count) * Math.PI * 2);
  return [
    plate(FOOT, 0, 0.28), drum(0.78, 0.78, 0.28, 0.44), drum(0.68, 0.66, 0.44, 0.56, SHADY), drum(0.72, 0.68, 0.56, BASE),
    shaft(BASE, top),
    drum(0.58, 0.58, top, top + 0.1), drum(0.47, 0.72, top + 0.1, tall - 0.2, SHADY),
    ...around(8, 0).flatMap((angle) => leaf(angle, 0.5, top + 0.1, 0.55, 0.34)),
    ...around(8, 0.5).flatMap((angle) => leaf(angle, 0.54, top + 0.1, 0.95, 0.34)),
    // The scrolls under the four corners of the plate.
    ...around(4, 0.5).map((angle) => painted(new CylinderGeometry(0.17, 0.17, 0.2, 10).rotateZ(Math.PI / 2).translate(0, tall - 0.36, 0.86).rotateY(angle), STONE)),
    plate(1.45, tall - 0.2, tall),
  ];
}
