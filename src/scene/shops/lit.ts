import type { Label } from '../labels.ts';
import type { Placed } from '../streetPlaces.ts';
import { ROOMS } from './kinds.ts';
import type { Shop } from './plan.ts';

/** Shops with a lower number than this stay dark at night. The shop material uses the same rule. */
export const DARK = 0.25;

/** Whether a shop's lights are on at night, so that it lights the ground in front of it. */
export const isLit = ({ kind, seed, upper }: Pick<Shop, 'kind' | 'seed' | 'upper'>) =>
  !upper && (ROOMS as readonly string[]).includes(kind) && (seed * 13) % 1 >= DARK;

type Light = readonly [red: number, green: number, blue: number];
/** The light of shops at night, from the warmest to the coolest white. */
export const TONES: readonly [warm: Light, cool: Light] = [[1.15, 0.92, 0.66], [0.94, 1, 1.1]];
/** Where the light of a shop lies between the two. The shop material uses the same rule, so window and ground match. */
export const toneOf = ({ seed }: Pick<Shop, 'seed'>): number => (seed * 23) % 1;

/** The middle and the width of a shop: of its one opening, or of its door and all its windows, on either side. */
function reachOf(shop: Shop, i: number, shops: readonly Shop[]): { at: Pool['at']; across: number } {
  const dir = [Math.cos(shop.turn), -Math.sin(shop.turn)] as const;
  let [low, high] = [-shop.size[0] / 2, shop.size[0] / 2];
  for (let k = i + 1; shops[k]?.part; k++) {
    const { at, size } = shops[k]!;
    const along = (at[0] - shop.at[0]) * dir[0] + (at[2] - shop.at[2]) * dir[1];
    low = Math.min(low, along - size[0] / 2);
    high = Math.max(high, along + size[0] / 2);
  }
  const middle = (low + high) / 2;
  return { at: [shop.at[0] + dir[0] * middle, shop.at[2] + dir[1] * middle], across: high - low };
}

/** Of the shops with their lights on, this share also lights its sign. */
const SIGNS_LIT = 0.6;

/** The ids of the signs that shine at night: some of those over a shop whose lights are on. */
export function litSigns(signs: readonly Label[], shops: readonly Shop[]): Set<string> {
  const open = shops.flatMap((s, i) => (isLit(s) && (s.seed * 37) % 1 < SIGNS_LIT ? [reachOf(s, i, shops)] : []));
  return new Set(signs.filter((sign) => sign.kind === 'shop' && open.some(({ at, across }) =>
    Math.hypot(at[0] - sign.at[0], at[1] - sign.at[2]) < across / 2)).map((sign) => sign.id));
}

/** Light on the ground: it starts at `at`, `wide` meters across, and runs `far` meters the way it faces. `tone` goes from 0 for warm to 1 for cool. */
export type Pool = { at: [x: number, z: number]; turn: number; wide: number; far: number; tone: number };
/** From the middle of a kiosk to its front. */
export const KIOSK_FRONT = 1;

/** The ground in front of every lit shop and every kiosk. */
export const lightPools = (shops: readonly Shop[], kiosks: readonly Placed[]): Pool[] => [
  ...shops.flatMap((shop, i): Pool[] => {
    if (!isLit(shop)) return [];
    const { at, across } = reachOf(shop, i, shops);
    return [{ at, turn: shop.turn, wide: across + 2.4, far: 6.4, tone: toneOf(shop) }];
  }),
  ...kiosks.map(({ at, turn }): Pool => ({
    at: [at[0] + Math.sin(turn) * KIOSK_FRONT, at[1] + Math.cos(turn) * KIOSK_FRONT], turn, wide: 3.4, far: 3, tone: 0,
  })),
];

/** How much of its lamp a point of a kiosk gets, from 0 to 1. Only the inside above the counter, brightest at the top. */
export const kioskLight = (x: number, y: number, z: number): number =>
  Math.abs(x) < 0.935 && z > -0.93 && z < 1.3 && y > 1 && y < 2.36 ? 0.45 + 0.55 * ((y - 1) / 1.36) : 0;
