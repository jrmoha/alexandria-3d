import type { Label } from '../labels.ts';
import type { Placed } from '../streetPlaces.ts';
import { ROOMS } from './kinds.ts';
import type { Shop } from './plan.ts';

/** Shops with a lower number than this stay dark at night. The shop material uses the same rule. */
export const DARK = 0.25;

/** Whether a shop's lights are on at night, so that it lights the ground in front of it. */
export const isLit = ({ kind, seed, upper }: Pick<Shop, 'kind' | 'seed' | 'upper'>) =>
  !upper && (ROOMS as readonly string[]).includes(kind) && (seed * 13) % 1 >= DARK;

/** Of the shops with their lights on, this share also lights its sign. */
const SIGNS_LIT = 0.6;

/** The ids of the signs that shine at night: some of those over a shop whose lights are on. */
export function litSigns(signs: readonly Label[], shops: readonly Shop[]): Set<string> {
  const open = shops.filter((s) => isLit(s) && (s.seed * 37) % 1 < SIGNS_LIT);
  return new Set(signs.filter((sign) => sign.kind === 'shop' && open.some(({ at, size }) =>
    Math.hypot(at[0] - sign.at[0], at[2] - sign.at[2]) < size[0] / 2)).map((sign) => sign.id));
}

/** Light on the ground: it starts at `at`, `wide` meters across, and runs `far` meters the way it faces. */
export type Pool = { at: [x: number, z: number]; turn: number; wide: number; far: number };
/** From the middle of a kiosk to its front. */
export const KIOSK_FRONT = 1;

/** The ground in front of every lit shop and every kiosk. */
export const lightPools = (shops: readonly Shop[], kiosks: readonly Placed[]): Pool[] => [
  ...shops.filter(isLit).map(({ at, size, turn }): Pool => ({ at: [at[0], at[2]], turn, wide: size[0] + 1.8, far: 4.4 })),
  ...kiosks.map(({ at, turn }): Pool => ({
    at: [at[0] + Math.sin(turn) * KIOSK_FRONT, at[1] + Math.cos(turn) * KIOSK_FRONT], turn, wide: 3.4, far: 3,
  })),
];

/** How much of its lamp a point of a kiosk gets, from 0 to 1. Only the inside above the counter, brightest at the top. */
export const kioskLight = (x: number, y: number, z: number): number =>
  Math.abs(x) < 0.935 && z > -0.93 && z < 1.3 && y > 1 && y < 2.36 ? 0.45 + 0.55 * ((y - 1) / 1.36) : 0;
