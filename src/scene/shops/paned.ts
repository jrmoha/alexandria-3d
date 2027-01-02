import { toNumber } from '../../shared/facades.ts';
import type { Box } from '../details.ts';
import type { RealShop } from './real.ts';

/** One opening of a front: a display window, or a glass door that reaches the step. */
export type Opening = { along: number; up: number; size: [across: number, up: number]; door: boolean };
type Front = { boxes: Box[]; openings: Opening[] };

/** Meters. A row of windows on a wooden base, as at Elite in street photo 7. */
const STEP = 0.24;
const SILL = 1.02;
const TOP = 2.78;
const PILLAR = 0.3;
const DOOR = 1.6;
const SIDE = 0.7;
/** The opening starts below the sill, because the lowest part of it is drawn as a painted base. */
const HIDDEN = 0.4;
const FRAME = 0.09;
const BAR = 0.035;
const COLUMNS = 6;

/**
 * A glass door, then sash windows with small panes between wooden pillars, and a strip of wall. `inner` is the room between the
 * shop's own pillars, `high` the height where its band starts, and `place` puts things on the wall, from its middle to the right as you look at it.
 */
export function panedFront(real: RealShop, inner: number, high: number, turn: number, place: (along: number, up: number, out: number) => Box['at']): Front {
  const [paint, white] = [toNumber(real.clad ?? real.board), toNumber(real.panes ?? '#ffffff')];
  const boxes: Box[] = [];
  /** From one end to the other, from low to high, and from the wall to its front. */
  const add = (from: number, to: number, low: number, top: number, back: number, front: number, color: number) => {
    boxes.push({ at: place((from + to) / 2, (low + top) / 2, (back + front) / 2), size: [to - from, top - low, front - back], turn, color });
  };
  const left = -inner / 2;
  const first = left + DOOR;
  const room = inner / 2 - SIDE - first - PILLAR;
  const count = Math.max(1, Math.round(room / 2.05));
  const each = room / count;
  const openings: Opening[] = [{ along: left + DOOR / 2, up: STEP, size: [DOOR, TOP - STEP], door: true }];

  // The base under the windows, the band over everything, and the strip at the end.
  add(first + 0.02, inner / 2 + 0.03, STEP - 0.02, SILL - 0.03, 0, 0.1, paint);
  add(left - 0.03, inner / 2 + 0.04, TOP - 0.02, high + 0.02, 0, 0.11, paint);
  add(inner / 2 - SIDE, inner / 2 + 0.02, SILL - 0.05, TOP, 0, 0.09, paint);
  for (let i = 0; i <= count; i++) add(first + i * each, first + i * each + PILLAR, STEP - 0.01, TOP + 0.01, 0, 0.15, paint);

  for (let i = 0; i < count; i++) {
    const [from, to] = [first + i * each + PILLAR, first + (i + 1) * each];
    const wide = to - from;
    openings.push({ along: (from + to) / 2, up: SILL - HIDDEN, size: [wide, TOP - SILL + HIDDEN], door: false });
    // A raised panel on the base, and the sill.
    add(from + 0.14, to - 0.14, STEP + 0.16, SILL - 0.2, 0.08, 0.125, paint);
    add(from - 0.05, to + 0.05, SILL - 0.06, SILL + 0.02, 0.01, 0.2, white);
    // The frame, and the rail where the two sashes meet.
    for (const at of [from - 0.01, to - FRAME + 0.01]) add(at, at + FRAME, SILL, TOP, 0.01, 0.1, white);
    const middle = (SILL + TOP) / 2;
    const [a, b] = [from + FRAME - 0.03, to - FRAME + 0.03];
    for (const [low, top] of [[SILL, SILL + 0.07], [middle - 0.04, middle + 0.04], [TOP - 0.07, TOP]] as const) add(a, b, low, top, 0.02, 0.085, white);
    for (const up of [(SILL + middle) / 2, (middle + TOP) / 2]) add(a + 0.01, b - 0.01, up - BAR / 2, up + BAR / 2, 0.025, 0.06, white);
    for (let k = 1; k < COLUMNS; k++) {
      // The one in the middle covers a bar of the glass behind it.
      const half = k * 2 === COLUMNS ? 0.04 : BAR / 2;
      const x = a + ((b - a) * k) / COLUMNS;
      add(x - half, x + half, SILL + 0.01, TOP - 0.01, 0.025, 0.065, white);
    }
  }
  // Two rolled-up awnings, whose edges hang down.
  const half = Math.ceil(count / 2);
  for (const [i, n] of [[0, half], [half, count - half]] as const) {
    if (!n) continue;
    const [from, to] = [first + i * each + PILLAR - 0.08, first + (i + n) * each + 0.08];
    add(from, to, TOP + 0.02, TOP + 0.15, 0.1, 0.34, white);
    add(from + 0.03, to - 0.03, TOP - 0.22, TOP + 0.04, 0.31, 0.335, white);
  }
  return { boxes, openings };
}
