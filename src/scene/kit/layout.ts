import type { Facade } from '../../shared/facades.ts';

/** Where a window sits in its bay (0 to 1 across) and floor (0 to 1 up). The wall shader paints the same one. */
export const WINDOW = {
  tall: { half: 0.17, low: 0.2, high: 0.8 },
  wide: { half: 0.32, low: 0.3, high: 0.78 },
  none: { half: 0, low: 0.2, high: 0.8 },
} as const;

/** A shop opening in its bay and floor, starting at the street. */
export const SHOP = { half: 0.4, high: 0.76 } as const;

const BAY = 3.4;
/** Window bays along a wall. Walls under 2 m stay plain. */
export const bayCount = (length: number, bay = BAY) => (length < 2 ? 0 : Math.max(1, Math.round(length / bay)));
/** The window of a front. Wide bays leave more wall around it, not a wider window. */
export function windowOf({ windows, bay = BAY }: Pick<Facade, 'windows' | 'bay'>) {
  const { half, low, high } = WINDOW[windows];
  return { half: (half * BAY) / bay, low, high };
}

export type Shutter = 'open' | 'closed' | 'bare';
/** Turns a window state (0 to 10) into its shutters: closed below the first number, open below the second. */
export const SHUTTER_LIMITS = { none: [0, 0], mixed: [4, 9], open: [1, 10], closed: [8, 10] } as const;
export function shutterAt(facade: Facade, state: number): Shutter {
  const [closed, open] = SHUTTER_LIMITS[facade.shutters];
  return state < closed ? 'closed' : state < open ? 'open' : 'bare';
}

/** Groups of bays that share one balcony, as [first bay, how many]. */
export function balconySpans(where: Facade['balcony']['where'], bays: number, length: number): [number, number][] {
  const each = Array.from({ length: bays }, (_, i) => i);
  if (where === 'every') return each.map((i) => [i, 1]);
  if (where === 'some') return each.filter((i) => i % 3 === 1 || bays === 1).map((i) => [i, 1]);
  if (where === 'ends') return length <= 16 ? [[0, bays]] : [];
  if (where === 'none' || !bays) return [];
  const groups = Math.max(1, Math.round(bays / 8));
  const share = bays / groups;
  const wide = share >= 5 ? 3 : share >= 4 ? 2 : 1;
  return Array.from({ length: groups }, (_, g) => [Math.round((g + 0.5) * share - wide / 2), wide]);
}
