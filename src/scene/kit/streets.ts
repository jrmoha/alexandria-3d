import type { Pt } from '../../shared/geometry.ts';
import type { Wall } from '../walls.ts';

/** The middle of Saad Zaghloul Street, from its west end. The same line as way/29230136 in OSM. */
export const SAAD: readonly Pt[] = [
  [-266.61, 251.74], [-265.78, 251.57], [-219.02, 240.62], [-198.28, 234.55], [-188.67, 230.66], [-182.03, 226.65], [-154.52, 203.49], [-108.47, 158.32],
  [-94.56, 144], [-82.1, 131.19], [-30.97, 76.27], [4.8, 35.7], [47.61, -13.92], [65.84, -34.62], [74.32, -43.04], [83.22, -51.65],
];

/**
 * The walls that get the building kit by rule: how many meters along the street their middle is, and the building.
 * The six houses in street.ts are not here. A new one goes at the end, because its place gives a wall its stains.
 */
const WALLS: readonly [along: number, id: string][] = [
  [5, 'gob/8G3F5VXW+7R4F'], [12, 'gob/8G3F5VXW+7V7C'], [19, 'way/916734846'], [25, 'gob/8G3F5VXW+8W29'], [38, 'gob/8G3F5VXW+7XMW'],
  [55, 'way/1071216959'], [64, 'way/1050646523'], [91, 'way/1050646523'], [113, 'way/1050646523'], [118, 'way/1050646522'],
  [144, 'way/1050646525'], [145, 'way/1071216956'], [167, 'way/1050646526'], [167, 'way/1071216957'], [180, 'way/1050646526'],
  [193, 'way/1287095285'], [315, 'gen/way/1283326434/3/r/28'], [331, 'way/1275993678'], [347, 'gen/way/29230136/11/r/40'],
  [362, 'way/1051627085'], [368, 'gob/8G3F5WX2+X326'], [377, 'way/263558576'], [382, 'gob/8G3F6W22+23MW'], [391, 'gob/8G3F6W22+23MW'],
  [396, 'gob/8G3F6W22+3446'], [402, 'gob/8G3F6W22+34M8'], [404, 'way/263558577'], [407, 'gob/8G3F6W22+4485'], [412, 'gob/8G3F6W22+4485'],
  [446, 'way/559460421'], [459, 'gen/way/29230136/14/r/4'],
  [339, 'gen/way/178199809/1/l/30'], [430, 'gen/way/178199827/4/r/58'], [408, 'gen/way/178199827/4/l/54'],
];

/** Houses on the street that keep their old front, and why. */
export const LEFT_OUT: ReadonlyMap<string, string> = new Map([
  ['way/1050646527', 'The Chicurel Building is only seen from far away in the photos, so it stays as it is. See docs/reference/kit.md'],
  ['way/1051627084', 'It has one floor, and the kit is for the floors above the shops'],
]);

type Side = Pick<Wall, 'a' | 'dir' | 'normal' | 'length'>;
/** Walls farther from the middle of the street look at another one. */
const HALF_STREET = 15.5;

/** Where a wall stands on a street: meters from its start, and which side. Nothing if it doesn't look at it. */
export function placeOn(line: readonly Pt[], { a, dir, normal, length }: Side, reach = HALF_STREET): { along: number; side: 1 | -1 } | null {
  const [x, z] = [a[0] + (dir[0] * length) / 2, a[1] + (dir[1] * length) / 2];
  let best: { along: number; side: 1 | -1; far: number } | null = null;
  let run = 0;
  for (const [i, end] of line.entries()) {
    const start = line[i - 1];
    if (!start) continue;
    const part = Math.hypot(end[0] - start[0], end[1] - start[1]);
    const [ux, uz] = [(end[0] - start[0]) / part, (end[1] - start[1]) / part];
    const along = (x - start[0]) * ux + (z - start[1]) * uz;
    const off = (z - start[1]) * ux - (x - start[0]) * uz;
    const facing = normal[1] * ux - normal[0] * uz;
    if (along > -2 && along < part + 2 && Math.abs(off) < reach && facing * off < 0 && Math.abs(facing) > 0.85 && (!best || Math.abs(off) < best.far)) {
      best = { along: run + along, side: off > 0 ? 1 : -1, far: Math.abs(off) };
    }
    run += part;
  }
  return best && { along: best.along, side: best.side };
}

const IDS: ReadonlySet<string> = new Set(WALLS.map(([, id]) => id));

/** The place of a wall in the list, or -1. A building can have more than one wall on the street. */
export function wallNumber(id: string, wall: Side): number {
  if (!IDS.has(id)) return -1;
  const here = placeOn(SAAD, wall);
  return here ? WALLS.findIndex(([along, name]) => name === id && Math.abs(along - here.along) < 3) : -1;
}

/** The place of a building's first wall in the list. It gives all its walls the same doors, roof edge and wear. */
export const firstNumber = (id: string) => WALLS.findIndex(([, name]) => name === id);
