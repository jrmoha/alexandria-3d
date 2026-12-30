import type { Pt } from '../../shared/geometry.ts';
import type { Wall } from '../walls.ts';

/** The middle of Saad Zaghloul Street, from its west end. The same line as way/29230136 in OSM. */
export const SAAD: readonly Pt[] = [
  [-266.61, 251.74], [-265.78, 251.57], [-219.02, 240.62], [-198.28, 234.55], [-188.67, 230.66], [-182.03, 226.65], [-154.52, 203.49], [-108.47, 158.32],
  [-94.56, 144], [-82.1, 131.19], [-30.97, 76.27], [4.8, 35.7], [47.61, -13.92], [65.84, -34.62], [74.32, -43.04], [83.22, -51.65],
];

/** The middle of Nabi Daniel Street, from the south edge of the map toward the sea. The same line as way/25380975, way/1283326434 and way/1283326435 in OSM. */
export const NABI_DANIEL: readonly Pt[] = [
  [129.77, 478.68], [123.69, 462.1], [109.21, 422.88], [88.9, 368.6], [77.55, 340.33], [72.31, 327.34], [68.31, 317.07], [58.24, 291.54], [43.54, 255.35],
  [4.53, 158], [-11.03, 118.68], [-24.87, 83.61], [-27.18, 80.09], [-30.97, 76.27],
  [-59.29, 52.59], [-67.43, 45], [-71.27, 39.54], [-74.93, 31.6], [-76.92, 23.1], [-78.94, 15.63], [-80.66, 10.83], [-81.88, 7.94], [-82.63, 6.27], [-117.5, -74.34], [-121.74, -83.87],
];

/** Walls that get the building kit by rule: how many meters along the street their middle is, and the building. */
type Walls = readonly (readonly [along: number, id: string])[];
/** The six houses in street.ts are not here. */
const ON_SAAD: Walls = [
  [5, 'gob/8G3F5VXW+7R4F'], [12, 'gob/8G3F5VXW+7V7C'], [19, 'way/916734846'], [25, 'gob/8G3F5VXW+8W29'], [38, 'gob/8G3F5VXW+7XMW'],
  [55, 'way/1071216959'], [64, 'way/1050646523'], [91, 'way/1050646523'], [113, 'way/1050646523'], [118, 'way/1050646522'],
  [144, 'way/1050646525'], [145, 'way/1071216956'], [167, 'way/1050646526'], [167, 'way/1071216957'], [180, 'way/1050646526'],
  [193, 'way/1287095285'], [315, 'gen/way/1283326434/3/r/28'], [331, 'way/1275993678'], [347, 'gen/way/29230136/11/r/40'],
  [362, 'way/1051627085'], [368, 'gob/8G3F5WX2+X326'], [377, 'way/263558576'], [382, 'gob/8G3F6W22+23MW'], [391, 'gob/8G3F6W22+23MW'],
  [396, 'gob/8G3F6W22+3446'], [402, 'gob/8G3F6W22+34M8'], [404, 'way/263558577'], [407, 'gob/8G3F6W22+4485'], [412, 'gob/8G3F6W22+4485'],
  [446, 'way/559460421'], [459, 'gen/way/29230136/14/r/4'],
  [339, 'gen/way/178199809/1/l/30'], [430, 'gen/way/178199827/4/r/58'], [408, 'gen/way/178199827/4/l/54'],
];
/** One side of the street, and then the other, so that neighbors have numbers that follow each other. */
const ON_NABI_DANIEL: Walls = [
  [32, 'way/1050090373'], [77, 'gob/8G3F5WW2+MC8Q'], [101, 'gob/8G3F5WW2+P9XW'], [133, 'gob/8G3F5WW2+V97X'], [156, 'gob/8G3F5WW2+W8JM'],
  [174, 'gen/way/234941312/1/l/10'], [191, 'gob/8G3F5WX2+373Q'], [216, 'way/1115210205'], [254, 'gob/8G3F5WX2+76MW'],
  [275, 'gen/way/1283326434/1/r/26'], [292, 'gen/way/1283326434/1/r/45'], [325, 'gen/way/1283326434/1/r/76'], [370, 'way/655976365'],
  [405, 'gen/way/1283326434/3/r/8'], [423, 'gen/way/1283326434/3/r/28'], [456, 'way/1275993678'], [8, 'way/1050090374'], [37, 'gob/8G3F5WW2+GC2C'],
  [49, 'gob/8G3F5WW2+G9M9'], [69, 'way/1162853379'], [78, 'way/1162853380'], [132, 'way/1162853376'], [159, 'gob/8G3F5WW2+W67F'],
  [191, 'gob/8G3F5WX2+25JC'], [195, 'gob/8G3F5WX2+25JC'], [209, 'gob/8G3F5WX2+34P8'], [215, 'gob/8G3F5WX2+34P8'], [223, 'gob/8G3F5WX2+44MM'],
  [228, 'gob/8G3F5WX2+44MM'], [253, 'way/1050646543'], [269, 'gen/way/1283326434/1/l/22'], [283, 'gen/way/1283326434/1/l/37'],
  [338, 'gen/way/1283326434/1/l/90'], [355, 'gen/way/1283326434/2/l/4'], [369, 'gen/way/1283326434/2/l/18'], [382, 'gen/way/1283326434/2/l/32'],
  [455, 'way/1050646528'], [550, 'way/1008650744'], [308, 'gen/way/1283326434/1/r/61'], [408, 'way/1275993677'],
];

/** The streets with the kit. A new one goes at the end, because the places in these lists give the walls their stains. */
export const STREETS: readonly { name: string; line: readonly Pt[]; walls: Walls }[] = [
  { name: 'Saad Zaghloul Street', line: SAAD, walls: ON_SAAD },
  { name: 'Nabi Daniel Street', line: NABI_DANIEL, walls: ON_NABI_DANIEL },
];

/** Houses on these streets that keep their old front, and why. */
export const LEFT_OUT: ReadonlyMap<string, string> = new Map([
  ['way/1050646527', 'The Chicurel Building is only seen from far away in the photos, so it stays as it is. See docs/reference/kit.md'],
  ['way/1051627084', 'It has one floor, and the kit is for the floors above the shops'],
  ['gob/8G3F5WW2+PF7V', 'It stands 19 m from the middle of Nabi Daniel Street, far behind the houses beside it'],
  ['way/1162853381', 'It has one floor, and the kit is for the floors above the shops'],
  ['way/1104033793', 'The Chamber of Commerce has columns and no windows, balconies or shops'],
  ['way/1113132943', 'The balconies of the New Capry Hotel run around its corner, and the kit has none like that'],
  ['way/110658142', 'The Cecil Hotel has balconies and window heads of its own, made from its photos, in landmarks.ts'],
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

const ALL = STREETS.flatMap(({ line, walls }) => walls.map(([along, id]) => ({ line, along, id })));
const IDS: ReadonlySet<string> = new Set(ALL.map(({ id }) => id));

/** The place of a wall in the lists, or -1. A building can have more than one wall on the street. */
export function wallNumber(id: string, wall: Side): number {
  if (!IDS.has(id)) return -1;
  return ALL.findIndex((known) => {
    const here = known.id === id ? placeOn(known.line, wall) : null;
    return here !== null && Math.abs(known.along - here.along) < 3;
  });
}

/** The place of a building's first wall in the lists. It gives all its walls the same doors, roof edge and wear. */
export const firstNumber = (id: string) => ALL.findIndex((known) => known.id === id);
