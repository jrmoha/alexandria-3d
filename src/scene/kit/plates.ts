import type { Pt } from '../../shared/geometry.ts';
import { pick } from '../../shared/hash.ts';
import type { Box } from '../details.ts';
import type { Wall } from '../walls.ts';
import type { Piece, StreetWork } from './street.ts';
import type { Wear } from './wear.ts';

/**
 * Signs of doctors and lawyers, as in photos 01, 09 and 10 of Saad Zaghloul Street. See docs/reference/kit.md. Some hang flat on the wall, and some
 * stick out on two irons and face along the street. They carry bars and no text, because we don't invent names.
 */

/**
 * The most signs on houses that photos show. 07 has one on the corner pharmacy, 01 has one on Premark.s, 04 and 09 have one each on number 47, 08 has none
 * for sure on the house of La Rose, and 09 has about twelve on the tower. Photos of Le Metropole show none, and those of Omar Effendi only on the tram side.
 */
const KNOWN: ReadonlyMap<string, number> = new Map([
  ['gen/way/29230136/9/r/4', 1], ['way/1050646529', 1], ['way/1275993677', 2], ['way/1287095285', 1], ['way/1284300574', 10],
  ['way/559460421', 0], ['way/263558577', 0],
]);

/** A part of a wall that is taken, in meters along it and up. */
type Taken = readonly [from: number, to: number, low: number, high: number];
/** How far each piece of the kit reaches from its place: to both sides, down and up. The test compares this with the files. */
const REACH: readonly (readonly [part: string, side: number, down: number, up: number])[] = [
  ['shutters/closed', 0.63, 0, 2.2], ['shutters/folding-closed', 0.63, 0, 2.2], ['shutters/folding-open', 0.68, 0, 2.2], ['shutters', 1.24, 0, 2.2],
  ['arch-head', 1, 0.02, 1.1], ['flat-head', 0.9, 0, 0.6], ['triangle-head', 0.95, 0, 0.6], ['air-conditioner', 0.4, 0.25, 0.65], ['cornice', 0.5, 0, 0.5],
];
/** Free wall around every sign. */
const MARGIN = 0.08;
/** Two signs on one wall are never closer than this. */
const APART = 2.6;
const TRIES = 400;
/** How far a sign that sticks out stays from the wall, so that an open shutter fits behind it. */
const GAP = 0.35;
/** Board, bars, and the strip under them. Faded, as paint in the sun is. */
const PAINT = [
  [0xd9d5c8, 0x2f4f7d, 0xa24038], [0xd9d5c8, 0x8f3a33, 0x33557f], [0x38587f, 0xdcd8cb, 0xc9b26a], [0xd2ceba, 0x3b3a38, 0x3f6f58],
  [0xd2ceba, 0x33557f, 0x2f2f30], [0x2b2c2d, 0xcfc48f, 0xd6d3c8], [0x2f2f30, 0xd6d3c8, 0xa24038], [0xd9d5c8, 0x356a58, 0x2f4f7d],
] as const;

type Hung = {
  id: string; wall: Wall; bays: number; floors: number; each: number; work: StreetWork; worn: Wear;
  place: (along: number, up: number, out: number) => Box['at'];
  /** How far ribs stand out from the wall. The signs hang between them. */
  proud: number;
  /** Size of a window. */
  window: { wide: number; tall: number };
  /** Whether the wall is free of the houses beside it. */
  clear: (from: number, to: number, out: number) => boolean;
};

export function doctorSigns({ id, wall, bays, floors, each, work, worn, place, proud, window, clear }: Hung): Box[] {
  const house = `${id}/${wall.seed}/plate`;
  const height = floors * each;
  const bay = wall.length / bays;
  const alongOf = ([x, , z]: Box['at']) => (x - wall.a[0]) * wall.dir[0] + (z - wall.a[1]) * wall.dir[1];
  const taken: Taken[] = [
    // A window with its frame and its sill.
    ...work.windows.map(({ along, up }): Taken => [along - window.wide / 2 - 0.15, along + window.wide / 2 + 0.15, up - 0.3, up + window.tall + 0.15]),
    ...work.pieces.flatMap(({ kind, at, scale }: Piece): Taken[] => {
      const reach = REACH.find(([part]) => kind.startsWith(part));
      if (!reach) return [];
      const [, side, down, up] = reach;
      const along = alongOf(at);
      return [[along - side * scale[0], along + side * scale[0], at[1] - down, at[1] + up * scale[1]]];
    }),
    // A balcony with its brackets. The ones that start at a ledge may be a room, and that is as high as its floor.
    ...work.shades.map(({ from, to, up }): Taken => [from - 0.1, to + 0.1, up - 0.7, up + (Math.abs((up + 0.02) / each - Math.round((up + 0.02) / each)) < 0.01 ? each - 0.3 : 1.15)]),
    ...work.blocks.map(({ along, up, size }): Taken => [along - size[0] / 2, along + size[0] / 2, up - size[1] / 2, up + size[1] / 2]),
    ...work.covered.map(({ from, to }): Taken => [from, to, 0, 2 * each + 0.15]),
    ...worn.boxes.map(({ at, size }): Taken => [alongOf(at) - size[0] / 2, alongOf(at) + size[0] / 2, at[1] - size[1] / 2, at[1] + size[1] / 2]),
    ...worn.cables.flatMap((cable) => cable.slice(1).map((end, i): Taken => {
      const [a, b] = [alongOf(cable[i]!), alongOf(end)];
      return [Math.min(a, b), Math.max(a, b), Math.min(cable[i]![1], end[1]) - 0.03, Math.max(cable[i]![1], end[1]) + 0.03];
    })),
    // The rain pipe.
    [0.2, 0.42, 0, height],
  ];

  const boxes: Box[] = [];
  const hung: Pt[] = [];
  const wanted = KNOWN.get(id) ?? Math.round((wall.length / 8) * (0.5 + pick(house, 'many', 0, 100) / 100));
  // The photos show none higher than the fifth floor above the shops.
  const top = Math.min(height, 6 * each) - 0.6;
  for (let n = 0; n < TRIES && hung.length < wanted; n++) {
    const key = `${house}/${n}`;
    const dice = (salt: string) => pick(key, salt, 0, 1000) / 1000;
    const flat = pick(key, 'flat', 0, 99) < 85;
    const wide = 1.26 + 0.26 * dice('wide');
    const tall = 0.66 + 0.16 * dice('tall');
    // A flat one fits between two windows or over one, because nothing else on a front leaves enough wall. Ribs stand between the windows.
    const half = pick(key, 'place', 0, 2 * bays);
    if (flat && proud > 0.2 && half % 2 === 0) continue;
    const along = flat ? (half * bay) / 2 + (dice('beside') - 0.5) * 0.3 : dice('along') * wall.length;
    // Clear of the ribs too, which stand where one window bay ends and the next begins.
    if (proud > 0.2 && Math.abs(along / bay - Math.round(along / bay)) * bay < (flat ? 0 : 0.35)) continue;
    const up = each + 0.6 + dice('up') ** 1.3 * (top - each - 1);
    const side = flat ? wide / 2 : 0.05;
    const own: Taken = [along - side - MARGIN, along + side + MARGIN, up - tall / 2 - MARGIN, up + tall / 2 + MARGIN];
    if (own[0] < 0.05 || own[1] > wall.length - 0.05 || own[2] < each + 0.12 || own[3] > top) continue;
    if (taken.some((t) => own[0] < t[1] && own[1] > t[0] && own[2] < t[3] && own[3] > t[2])) continue;
    // Signs in one row or one column would look copied.
    if (hung.some(([x, y]) => Math.hypot(x - along, y - up) < APART || Math.abs(y - up) < 0.25 || Math.abs(x - along) < 0.5)) continue;
    // Nobody could read one behind a railing, and the end of a balcony would hide one that hangs close beside it.
    if (work.shades.some((s) => own[0] < s.to + (flat ? 0 : 0.2) && own[1] > s.from - (flat ? 0 : 0.2) && own[2] < s.up + (flat ? each - 0.3 : 1.15) && own[3] > s.up - 0.7)) continue;
    if (!clear(own[0], own[1], flat ? 0.2 : GAP + wide)) continue;
    hung.push([along, up]);

    const [board, ink, strip] = PAINT[pick(key, 'paint', 0, PAINT.length - 1)]!;
    /** `x` runs along the board, and `front` away from its middle. */
    const add = (x: number, y: number, front: number, size: Box['size'], color: number, painted = true) => boxes.push({
      at: flat ? place(along + x, up + y, 0.145 + front) : place(along + front, up + y, GAP + wide / 2 + x), size, turn: wall.turn + (flat ? 0 : Math.PI / 2), color, ...(painted && { worn: 'paint' as const }),
    });
    const iron = 0x3d3b38;
    // Two irons hold it a little off the wall, in front of the ledges between the floors, or carry it above and below.
    for (const k of [-1, 1]) {
      if (flat) add(k * wide * 0.36, 0, -0.085, [0.05, tall * 0.8, 0.12], iron, false);
      else add(-GAP / 2, k * (tall / 2 + 0.02), 0, [wide + GAP, 0.04, 0.04], iron, false);
    }
    add(0, 0, 0, [wide, tall, 0.05], board);
    for (const face of flat ? [1] : [1, -1]) {
      /** Which way the right side of this face is. Bars start there, as Arabic lines do. */
      const right = flat ? -1 : face;
      const line = (y: number, long: number, thick: number) => add((right * (1 - long) * wide * 0.86) / 2, y * tall, face * 0.03, [wide * 0.86 * long, thick * tall, 0.02], ink);
      line(0.27, 0.6 + 0.4 * dice('name'), 0.2);
      for (let i = pick(key, 'lines', 2, 3); i--; ) line(0.05 - i * 0.13, 0.45 + 0.5 * dice(`line${i}`), 0.065);
      if (dice('strip') < 0.5) add(0, -0.42 * tall, face * 0.03, [wide * 0.98, 0.1 * tall, 0.02], strip);
    }
  }
  return boxes;
}
