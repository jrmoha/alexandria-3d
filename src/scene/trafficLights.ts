import { type BufferGeometry, CircleGeometry, CylinderGeometry } from 'three';
import { painted, paintedBox as box } from './geometry/painted.ts';
import type { Mast } from './trianonPlace.ts';

const [STEEL, BLACK, GLASS] = ['#a3a7a8', '#1b1d1f', '#2c2f31'];
const LIT = { red: '#f0200f', amber: '#ffb52e', green: '#0fd06a' } as const;
const HIGH = 6.6;
/** The arm meets the post here, and rises a little toward its end. */
const ARM_AT = 5.5;
const RISE = 0.055;

const pipe = (r: number, length: number, sides = 6) => new CylinderGeometry(r, r, length, sides, 1, true);

type Head = { x: number; y: number; z: number; lights: readonly (keyof typeof LIT)[] };

/** A black box with round lights under small roofs, its middle at x, y. Facing +z. */
const LIGHT = 0.31;
function head({ x, y, z, lights }: Head): BufferGeometry[] {
  const top = ((lights.length - 1) * LIGHT) / 2;
  return [
    box(0.34, lights.length * LIGHT + 0.06, 0.2, x, y, z, BLACK),
    ...lights.flatMap((_, i) => [
      painted(new CircleGeometry(0.11, 10).translate(x, y + top - i * LIGHT, z + 0.105), GLASS),
      // The roof over a light, open below.
      painted(new CylinderGeometry(0.13, 0.13, 0.2, 6, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(x, y + top - i * LIGHT, z + 0.2), BLACK),
      painted(new CylinderGeometry(0.125, 0.125, 0.2, 6, 1, true, Math.PI / 2, Math.PI).scale(-1, 1, 1).rotateX(Math.PI / 2).translate(x, y + top - i * LIGHT, z + 0.2), BLACK),
    ]),
  ];
}
const glow = ({ x, y, z, lights }: Head, lit: keyof typeof LIT): BufferGeometry[] => {
  const i = lights.indexOf(lit);
  return [painted(new CircleGeometry(0.11, 10).translate(x, y + ((lights.length - 1) * LIGHT) / 2 - i * LIGHT, z + 0.115), LIT[lit])];
};

const rise = (x: number) => ARM_AT + Math.abs(x) * RISE;
const heads = ({ arm, side }: Mast): Head[] => [1.5 * side, (arm - 0.5) * side].map((x) => ({ x, y: rise(x) - 0.1, z: 0.15, lights: ['red', 'amber', 'green'] }));
/** For people on foot, lower on the post. */
const WALK: Head = { x: 0.3, y: 2.7, z: 0, lights: ['red', 'green'] };

/** Two eights, as the countdown shows while it is off. */
const digits = (x: number, y: number, z: number) => [-0.15, 0.15].flatMap((d) => [
  ...[-0.16, 0, 0.16].map((up) => box(0.14, 0.035, 0.01, x + d, y + up, z, '#b9b56a')),
  ...[-0.085, 0.085].flatMap((side) => [-0.08, 0.08].map((up) => box(0.035, 0.11, 0.01, x + d + side, y + up, z, '#b9b56a'))),
]);

/** The post stands on y = 0, and its arm goes toward +x, or -x when `side` is -1. */
export function mast(m: Mast): BufferGeometry[] {
  const { arm, side, countdown } = m;
  const middle = (arm / 2) * side;
  return [
    painted(pipe(0.12, HIGH, 10).translate(0, HIGH / 2, 0), STEEL), painted(new CylinderGeometry(0.12, 0.12, 0.05, 10).translate(0, HIGH, 0), STEEL),
    box(0.5, 0.12, 0.5, 0, 0.06, 0, '#8d8a84'), painted(new CylinderGeometry(0.13, 0.24, 0.5, 8, 1, true).translate(0, 0.35, 0), STEEL),
    painted(pipe(0.055, arm * 1.002).rotateZ(Math.PI / 2 + side * Math.atan(RISE)).translate(middle, rise(middle), 0), STEEL),
    // A second pipe over the first part of the arm, and a slanting one under it.
    painted(pipe(0.035, arm * 0.45).rotateZ(Math.PI / 2).translate(arm * 0.225 * side, ARM_AT + 0.62, 0), STEEL),
    ...[0.15, 0.3, 0.45].map((k) => box(0.05, 0.62 - arm * k * RISE, 0.05, arm * k * side, (rise(arm * k) + ARM_AT + 0.62) / 2, 0, STEEL)),
    painted(pipe(0.035, 1.25).rotateZ((-Math.PI / 4) * side).translate(0.45 * side, ARM_AT - 0.42, 0), STEEL),
    ...heads(m).flatMap(head), ...head(WALK), box(0.3, 0.05, 0.05, 0.15, 2.7, 0, STEEL),
    ...(countdown ? [box(0.66, 0.5, 0.12, middle, rise(middle) + 0.05, 0.11, BLACK), ...digits(middle, rise(middle) + 0.05, 0.176)] : []),
  ];
}

/** The lights that are on. They shine at night. */
export const mastLights = (m: Mast): BufferGeometry[] => [...heads(m).flatMap((h) => glow(h, m.lit)), ...glow(WALK, m.lit === 'red' ? 'green' : 'red')];
