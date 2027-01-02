import { shade, toNumber } from '../../shared/facades.ts';
import type { Box } from '../details.ts';
import type { Opening } from './paned.ts';
import type { RealShop } from './real.ts';

/** Meters. A plain front with a door between two windows, under a band of slats with the name on plates, as at Trianon in street photo 5. */
const STEP = 0.24;
const SILL = 0.72;
const DOOR = 2;
const STONE = 0xa89a8e;
/** The base of the long side and of the corner, in the 2024 photo. */
export const BROWN = '#4b3a33';
export const WOOD = '#2b1b17';
const ROOF = 0x5a4a42;
const SLATS = 7;
/** The plates stand out as far as the board of any other sign. */
export const PLATE = { wide: 1.95, high: 0.66 } as const;

/** A long front has four plates. In steps between plates, it is this long, and starts this far before the first. */
const LONG = { steps: 5.46, before: 0.75, plates: 4, window: 2.2 } as const;

/** Where the middle of each plate is, from the middle of the front. A long front starts at its left end. */
export const plateSpots = (wide: number, long = false): number[] => (long
  ? Array.from({ length: LONG.plates }, (_, i) => wide * ((LONG.before + i) / LONG.steps - 0.5))
  : [-1, 0, 1].map((side) => side * (wide / 3 + 0.12)));

/**
 * `inner` is the room between the shop's own pillars, `high` the height where its band starts, `top` where it ends, and `place`
 * puts things on the wall, from its middle to the right as you look at it.
 */
export function slattedFront(real: RealShop, inner: number, high: number, top: number, turn: number, place: (along: number, up: number, out: number) => Box['at']) {
  const paint = toNumber(real.clad ?? real.board);
  const cloth = toNumber(real.cloth ?? '#6b2530');
  const base = real.long ? toNumber(BROWN) : STONE;
  const boxes: Box[] = [];
  const add = (from: number, to: number, low: number, up: number, back: number, front: number, color: number) => {
    boxes.push({ at: place((from + to) / 2, (low + up) / 2, (back + front) / 2), size: [to - from, up - low, front - back], turn, color });
  };
  const openings: Opening[] = [];
  const half = inner / 2;
  const wall = (from: number, to: number) => {
    add(from, to, STEP, high + 0.02, 0, 0.08, shade(paint, 0.93));
    // Blocks of plaster, with a groove between them.
    for (let i = 0; i < 5; i++) add(from + 0.05, to - 0.05, SILL + i * 0.46 + 0.02, Math.min(high, SILL + (i + 1) * 0.46 - 0.02), 0.04, 0.12, paint);
    add(from - 0.01, to + 0.01, STEP - 0.01, SILL, 0, 0.14, base);
  };
  const window = (from: number, to: number) => {
    const [middle, pane] = [(from + to) / 2, to - from];
    add(from, to, STEP - 0.02, SILL - 0.06, 0, 0.13, base);
    add(from - 0.03, to + 0.03, SILL - 0.08, SILL, 0, 0.2, toNumber(WOOD));
    openings.push({ along: middle, up: SILL - 0.02, size: [pane, high - SILL + 0.02], door: false });
    // Cloth on two arms, and the edge that hangs down in front.
    const [reach, tilt, hangs] = [1.05, 0.42, high - 0.12];
    const out = (reach / 2) * Math.cos(tilt) + 0.1;
    boxes.push({ at: place(middle, hangs - (reach / 2) * Math.sin(tilt), out), size: [pane + 0.3, 0.035, reach], turn, tilt, color: cloth, worn: 'cloth' });
    // The arms, just under the cloth.
    for (const s of [-1, 1]) boxes.push({ at: place(middle + s * (pane / 2 + 0.06), hangs - (reach / 2) * Math.sin(tilt) - 0.05, out), size: [0.045, 0.05, reach - 0.06], turn, tilt, color: 0x2a2422 });
    const [edge, front] = [hangs - reach * Math.sin(tilt), 0.1 + reach * Math.cos(tilt)];
    boxes.push({ at: place(middle, edge - 0.1, front), size: [pane + 0.3, 0.24, 0.03], turn, color: shade(cloth, 0.92), worn: 'cloth' });
  };
  if (real.long) {
    // Plain wall with a window under each plate.
    let from = -half - 0.03;
    for (const middle of plateSpots(inner, true)) {
      wall(from, middle - LONG.window / 2);
      window(middle - LONG.window / 2, middle + LONG.window / 2);
      from = middle + LONG.window / 2;
    }
    wall(from, half + 0.03);
  } else {
    openings.push({ along: 0, up: STEP, size: [DOOR, high - STEP], door: true });
    // On each side: a wall beside the door, a window, and a wall at the end.
    const [beside, end] = [0.75, 0.7];
    for (const side of [-1, 1]) {
      const spot = (near: number, far: number): [number, number] => (side > 0 ? [near, far] : [-far, -near]);
      wall(...spot(DOOR / 2, DOOR / 2 + beside));
      wall(...spot(half - end, half + 0.03));
      window(...spot(DOOR / 2 + beside, half - end));
    }
  }

  // The band: plain edges, and slats in front of a dark gap between the plates.
  // Each part ends a little beside the others, because two surfaces in the same place would flicker.
  const wide = half + 0.27;
  add(-wide, wide, high - 0.04, high + 0.14, 0, 0.24, paint);
  add(-wide, wide, top - 0.14, top, 0, 0.24, paint);
  add(-wide + 0.08, wide - 0.08, high + 0.1, top - 0.1, 0, 0.14, shade(paint, 0.42));
  const step = (top - high - 0.28) / SLATS;
  for (let i = 0; i < SLATS; i++) add(-wide + 0.12, wide - 0.12, high + 0.14 + (i + 0.25) * step, high + 0.14 + (i + 0.75) * step, 0.1, 0.2, paint);
  // A thin sheet of metal over it.
  boxes.push({ at: place(0, top + 0.05, 0.19), size: [wide * 2 + 0.16, 0.035, 0.42], turn, tilt: 0.12, color: ROOF });
  return { boxes, openings, frame: WOOD };
}
