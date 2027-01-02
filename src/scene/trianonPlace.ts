import type { Pt } from '../shared/geometry.ts';
import type { Paint } from './pavement.ts';

/**
 * The junction of Safia Zaghloul Street and Al Iskandar Al Akbar Street, in street photos 3 and 4.
 * See docs/reference/buildings.md. Where exactly things stand is measured by eye.
 */
const MIDDLE: Pt = [86, -56];
const near = ([x, z]: Pt, reach: number) => Math.hypot(x - MIDDLE[0], z - MIDDLE[1]) < reach;

/** A post with an arm over the road. Its lights face `turn`, and the arm goes to this side as you look at them: 1 is right, -1 is left. */
export type Mast = { key: string; at: Pt; turn: number; side: 1 | -1; arm: number; lit: 'red' | 'green'; countdown: boolean };
export const MASTS: readonly Mast[] = [
  // On the island between the two lanes on the sea side, with its arm toward the corner post. It is for cars from Saad Zaghloul Street.
  { key: 'mast/island', at: [81.85, -61.65], turn: -0.65, side: 1, arm: 8, lit: 'green', countdown: true },
  // At the corner across from Trianon, before KFC, with its arm over Safia Zaghloul Street.
  { key: 'mast/corner', at: [92.6, -54], turn: Math.atan2(-0.66, -0.75), side: 1, arm: 6.5, lit: 'red', countdown: false },
  // Further toward the sea, in front of the hotel. Photo 4 shows it from behind: it is for cars that come from the sea.
  { key: 'mast/hotel', at: [63.4, -63.85], turn: Math.atan2(-0.69, -0.72), side: -1, arm: 7, lit: 'red', countdown: true },
];

const YELLOW = '#c9a24a';
const RED = '#835a5d';
/** The corners of the yellow box, inside the crossings around it. */
const BOX: readonly Pt[] = [[83.5, -44.4], [75.9, -52.6], [82.2, -58.4], [90.3, -50.5]];

const line = (a: Pt, b: Pt, width: number, color: string): Paint => {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dir: [(b[0] - a[0]) / length, (b[1] - a[1]) / length], length, width, color };
};

const FRONT: { dir: Pt; middle: Pt } = { dir: [0.66, 0.751], middle: [88.25, -45.95] };
/** Photo 4 shows a manhole cover on this crossing that isn't painted over. */
export const onCrossing = ([x, z]: Pt) => Math.hypot(x - FRONT.middle[0], z - FRONT.middle[1]) < 4;

/** The crossing in front in photo 4, over the south-east arm of the junction. */
export function frontCrossing(length: number): Paint[] {
  const { dir, middle } = FRONT;
  return Array.from({ length: 10 }, (_, i): Paint => {
    const across = i - 4.5;
    return { at: [middle[0] - dir[1] * across, middle[1] + dir[0] * across], dir, length, width: 0.5 };
  });
}

/**
 * The crossing over Al Iskandar Al Akbar Street in photo 3, right beside the yellow box. The general rule would put it about 13 m farther
 * from the junction. It runs from the island with the post to the corner in front of the old cinema.
 */
const SIDE: { dir: Pt; middle: Pt; count: number } = { dir: [0.698, -0.716], middle: [87.4, -56.05], count: 10 };
export function sideCrossing(length: number): Paint[] {
  const { dir, middle, count } = SIDE;
  return Array.from({ length: count }, (_, i): Paint => {
    const across = i - (count - 1) / 2;
    return { at: [middle[0] - dir[1] * across, middle[1] + dir[0] * across], dir, length, width: 0.5 };
  });
}
/** The stripes of the general rule that this one replaces. */
export const isReplaced = ({ at }: Paint) => Math.hypot(at[0] - 95.9, at[1] + 66.6) < 5;

/** Red between the white stripes of these crossings, and a yellow box with a cross. */
export function junctionPaint(stripes: readonly Paint[]): Paint[] {
  const own = stripes.filter((s) => near(s.at, 19));
  const bands = own.flatMap((a) => own.flatMap((b): Paint[] => {
    const [dx, dz] = [b.at[0] - a.at[0], b.at[1] - a.at[1]];
    const beside = -dx * a.dir[1] + dz * a.dir[0];
    // Only the next stripe of the same crossing, on one side.
    if (Math.abs(beside - 1) > 0.01 || Math.abs(dx * a.dir[0] + dz * a.dir[1]) > 0.01) return [];
    return [{ at: [a.at[0] + dx / 2, a.at[1] + dz / 2], dir: a.dir, length: a.length - 0.04, width: 0.48, color: RED }];
  }));
  const [a, b, c, d] = BOX as [Pt, Pt, Pt, Pt];
  const sides = [line(a, b, 0.3, YELLOW), line(b, c, 0.2, YELLOW), line(c, d, 0.2, YELLOW), line(d, a, 0.2, YELLOW)];
  return [...bands, ...sides, line(a, c, 0.2, YELLOW), line(b, d, 0.2, YELLOW)];
}
