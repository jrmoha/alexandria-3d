import { AMIR, amirBlocks, amirSigns } from './amirPlace.ts';
import { FRONT, METRO, metroCorner } from './cinemaPlace.ts';
import { type Facade, shade, toNumber } from '../shared/facades.ts';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import type { Box } from './details.ts';
import { FEITER, feiterBlocks, feiterSigns } from './feiterPlace.ts';
import type { Dressed } from './geometry/buildings.ts';
import type { Front, Part } from './kit/front.ts';
import { bayCount } from './kit/layout.ts';
import type { Label } from './labels.ts';
import { GATE, gateBlocks, HALL_FRONT, hallBlocks } from './operaPlace.ts';
import { RIO, rioBuilding } from './rioPlace.ts';
import { BROWN } from './shops/slatted.ts';
import { strandGlass } from './strand.ts';
import { STRAND, strandBlock, strandSigns } from './strandPlace.ts';
import { isCorner, METROPOLE, metropoleWalls } from './metropolePlace.ts';
import { type Wall, wallsOf } from './walls.ts';

type Building = Area['buildings'][number];

const CECIL = 'way/110658142';
const TOWER = 'way/1284300574';
/** The Triomphe Hotel is on the fifth floor here. */
const TRIOMPHE = 'way/1050646530';
/** The dark brown arcaded building across the side street from the hotel. It fills two generated plots. */
const EAVES: ReadonlySet<string> = new Set(['gen/way/687668605/9/r/0', 'gen/way/97409612/1/r/6']);
const QNB = 'way/604771022';
const K_TRAVEL = 'way/1050646538';
const OMAR = 'way/263558577';
/** Alexa Tower stands on two generated plots, side by side along Safia Zaghloul Street. */
const ALEXA = ['gen/way/42316059/16/r/4', 'gen/way/42316059/17/r/2'] as const;

const between = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Buildings with a low row of shops in front: how deep the row is and how high, in meters. The rest stands behind it. */
const ROWS: ReadonlyMap<string, { deep: number; high: number }> = new Map([
  [OMAR, { deep: 7, high: 8 }],
  ['way/263558576', { deep: 6, high: 4 }],
]);

/** The tower at 43 Saad Zaghloul St has a lower block on the street side, and so do two buildings by the tram. The blocks together keep the real outline. */
export function stepped(dressed: Dressed): Dressed[] {
  const { building, facade } = dressed;
  const row = ROWS.get(building.id);
  if (row) {
    // The street side runs from the last point to the first.
    const { outer } = building;
    const [first, second, before, last] = [outer[0]!, outer[1]!, outer.at(-2)!, outer.at(-1)!];
    const inward = (a: Pt, b: Pt) => between(a, b, row.deep / Math.hypot(b[0] - a[0], b[1] - a[1]));
    const [left, right] = [inward(first, second), inward(last, before)];
    const low: Facade = {
      ...facade, floors: undefined, wall: '#cdc3b4', trim: '#d9d1c4', windows: 'wide', shutters: 'none',
      balcony: { rail: 'iron', where: 'none', from: 1 }, roof: 'plain', heads: ['none'],
    };
    return [
      { facade: low, building: { ...building, outer: [first, left, right, last], height: row.high } },
      { facade, building: { ...building, outer: [left, ...outer.slice(1, -1), right] } },
    ];
  }
  if (building.id === AMIR) return amirBlocks(dressed);
  if (building.id === STRAND) return [strandBlock(dressed)];
  if (building.id === RIO) return [{ facade, building: rioBuilding(building) }];
  if (building.id === GATE) return gateBlocks(building).map((b) => ({ facade, building: b }));
  if (building.id === HALL_FRONT) {
    // The photos show the front only, so the part behind it gets typical windows, far apart.
    const rear: Facade = { ...facade, windows: 'tall', shutters: 'closed', bay: 5.5 };
    return hallBlocks(building).map((b, i) => ({ facade: i ? facade : rear, building: b }));
  }
  const feiter = building.id === FEITER ? feiterBlocks(building) : null;
  if (feiter) {
    const low: Facade = { ...facade, floors: 1, wall: '#ddd4c2', trim: '#e4dccb', balcony: { rail: 'iron', where: 'none', from: 1 }, roof: 'plain', heads: ['none'] };
    return [{ facade: low, building: feiter.low }, { facade, building: feiter.tall }];
  }
  if (building.id !== TOWER || building.outer.length !== 4) return [dressed];
  const [a, b, c, d] = building.outer as [Pt, Pt, Pt, Pt];
  const [bc, ad] = [between(b, c, 0.45), between(a, d, 0.45)];
  return [
    { facade, building: { ...building, outer: [a, b, bc, ad], height: 40 } },
    { facade, building: { ...building, outer: [ad, bc, c, d] } },
  ];
}

/** What makes a few buildings special, seen in the photos listed in docs/reference/buildings.md. */
export function landmarkDetails(building: Building, facade: Facade): Front {
  const front: Front = { boxes: [], parts: [], shades: [] };
  if (building.id === CECIL) for (const wall of wallsOf(building, [])) cecil(front, building, facade, wall);
  if (ROWS.has(building.id) && building.height === ROWS.get(building.id)!.high) tiled(front, tramSide(building));
  if (building.id === STALLS) stalls(front, building);
  if (isAlexa(building.id)) for (const wall of wallsOf(building, [])) alexa(front, building, facade, wall);
  if (EAVES.has(building.id)) for (const wall of wallsOf(building, [])) eaves(front, building, facade, wall);
  if (building.id === QNB) for (const wall of wallsOf(building, [])) qnb(front, building, facade, wall);
  if (building.id === METRO) metroRows(front, building);
  if (building.id === KFC) kfc(front, building);
  if (building.id === STRAND) front.boxes.push(...strandGlass(building));
  if (building.id === METROPOLE) for (const wall of wallsOf(building, []).filter(isCorner)) metropoleCorner(front, wall);
  if (building.id === TOWER) for (const wall of wallsOf(building, [])) fins(front, building, facade, wall);
  return front;
}

function tools({ boxes, parts }: Front, { a, dir, normal, turn }: Wall) {
  const place = (along: number, up: number, out: number): Box['at'] => [
    a[0] + dir[0] * along + normal[0] * out, up, a[1] + dir[1] * along + normal[1] * out,
  ];
  return {
    slab: (along: number, up: number, out: number, size: Box['size'], color: number, tilt = 0) =>
      boxes.push({ at: place(along, up, out), size, turn, color, tilt, ...((color === DARK_GLASS || color === BLUE_GLASS) && { glass: true }) }),
    add: (kind: Part['kind'], along: number, up: number, out: number, scale: Part['scale'], color: number) =>
      parts.push({ kind, at: place(along, up, out), scale, turn, color }),
  };
}

/** Cream plaster around Le Metropole's round corner, and a dark folding gate in the middle. Its canopy is in metropole.ts. */
function metropoleCorner(front: Front, wall: Wall) {
  const { slab } = tools(front, wall);
  const { length } = wall;
  const [middle, cream, iron] = [length / 2, 0xe6d8b4, 0x2c2524];
  // The two outer pieces go on until they meet Trianon's fronts.
  const on = length < 2 ? 0.16 : 0;
  const side = middle + (wall.normal[1] < 0 ? -on : on) / 2;
  slab(side, 1.96, 0.04, [length + 0.06 + on, 3.9, 0.1], cream);
  slab(side, 0.34, 0.07, [length + 0.1 + on, 0.68, 0.12], toNumber(BROWN));
  if (length < 2) return;
  for (const s of [-1, 1]) slab(middle + s * 1.08, 1.4, 0.11, [0.26, 2.8, 0.22], 0xd9caa6);
  slab(middle, 2.78, 0.11, [2.44, 0.16, 0.26], 0xd9caa6);
  slab(middle, 1.38, 0.1, [1.9, 2.64, 0.1], 0x171312);
  for (let i = 0; i < 13; i++) slab(middle + (i - 6) * 0.15, 1.38, 0.16, [0.035, 2.6, 0.03], iron);
  for (const up of [0.5, 1.4, 2.3]) slab(middle, up, 0.165, [1.9, 0.05, 0.03], iron);
}

/** The wall toward the tram, which is north-west of these buildings. */
const tramSide = (building: Building): Wall =>
  wallsOf(building, []).reduce((best, w) => (w.normal[0] + w.normal[1] < best.normal[0] + best.normal[1] ? w : best));

/** A narrow tile roof over the shops. */
function tiled(front: Front, wall: Wall) {
  const { slab } = tools(front, wall);
  slab(wall.length / 2, 4.12, 0.42, [wall.length, 0.1, 0.95], TILES, 0.42);
  for (let k = 0; k < Math.floor(wall.length / 0.5); k++) slab((k + 0.5) * 0.5, 4.18, 0.42, [0.1, 0.1, 0.95], shade(TILES, 0.84), 0.42);
}

/** Cloth stalls in front of a torn-down plot, between a lane and قمر. */
const STALLS = 'gen/way/42316059/15/r/16';
const CLOTHS = [0x8a5f45, 0x2c5a9c, 0xb9b8b2, 0x8f5a3c, 0xa7a59d, 0xb4b1a8];
function stalls(front: Front, building: Building) {
  // The tower and its neighbors face the same way. قمر has the half next to the tower.
  const wall = alexaStreet(building);
  const { slab } = tools(front, wall);
  const half = wall.length / 2;
  const start = wall.dir[0] > 0 ? 0 : half;
  const each = half / CLOTHS.length;
  CLOTHS.forEach((color, i) => slab(start + (i + 0.5) * each, 1.22, 0.28, [each - 0.06, 2.4 - (i % 2) * 0.12, 0.5], color));
  slab(start + half / 2, 2.62, 0.5, [half, 0.06, 1.3], 0x8fa3b4, 0.16);
  for (let k = 0; k < Math.floor(half / 0.4); k++) slab(start + (k + 0.5) * 0.4, 2.66, 0.5, [0.08, 0.06, 1.3], 0x748a9d, 0.16);
}

const isAlexa = (id: string) => (ALEXA as readonly string[]).includes(id);
/** The tower's wall on Safia Zaghloul Street, to the north-east. */
const alexaStreet = (building: Building): Wall =>
  wallsOf(building, []).reduce((best, w) => (w.normal[0] - w.normal[1] > best.normal[0] - best.normal[1] ? w : best));
const JUT = 1.8;

/** Alexa Tower: an open front two floors high, a block of white panels standing out above it, then blue glass. */
function alexa(front: Front, building: Building, facade: Facade, wall: Wall) {
  const { slab } = tools(front, wall);
  const each = building.height / 10;
  const beige = toNumber(facade.trim);
  const [from, to, top] = [each * 2 - 0.3, each * 4.3, building.height];
  if (wall.a !== alexaStreet(building).a) {
    // Plain sides, with seven rows of small windows.
    for (let row = 0; row < 7; row++) for (const share of [0.5, 0.8]) for (const k of [-0.6, 0.6]) {
      const along = wall.normal[0] < 0 && wall.normal[1] < 0 && wall.dir[0] > 0 ? 1 - share : share;
      slab(wall.length * along + k, to + ((row + 0.55) * (top - to)) / 7, 0.03, [0.9, 1.5, 0.08], DARK_GLASS);
    }
    // On the open side the glass and the panels go a little way around the corner.
    if (building.id !== ALEXA[0] || wall.normal[0] + wall.normal[1] > -1) return;
    const corner = alexaStreet(building);
    const ends: Pt[] = [corner.a, [corner.a[0] + corner.dir[0] * corner.length, corner.a[1] + corner.dir[1] * corner.length]];
    const atStart = ends.some((p) => Math.hypot(p[0] - wall.a[0], p[1] - wall.a[1]) < 0.5);
    const from0 = (d: number) => (atStart ? d : wall.length - d);
    slab(from0(1.5), (to + top) / 2, 0.12, [3, top - to, 0.24], BLUE_GLASS);
    for (const d of [1, 2]) slab(from0(d), (to + top) / 2, 0.25, [0.06, top - to, 0.05], 0x222a35);
    for (let k = 1; k < 17; k++) slab(from0(1.5), to + (k * (top - to)) / 17, 0.25, [3, 0.05, 0.05], 0x222a35);
    slab(from0(3.2), (from + to) / 2, 0.15, [6.4, to - from, 0.3], beige);
    slab(from0(3.2), (from + to) / 2 + 0.28, 0.3, [5.8, to - from - 2.15, 0.06], 0xc6cbcb);
    for (const d of [1.5, 2.7, 3.9, 5.1]) slab(from0(d), (from + to) / 2 + 0.28, 0.32, [0.05, to - from - 2.15, 0.05], 0x6c7172);
    return;
  }
  // Both plots reach over the narrow gap between them, so the front is one piece.
  const first = building.id === ALEXA[0];
  const towardOther = wall.dir[0] > 0 === first;
  const [start, end] = towardOther ? [0, wall.length + 0.9] : [first ? 0 : -0.9, wall.length];
  const [middle, wide] = [(start + end) / 2, end - start];

  // Black pillars, and a dark second floor behind them.
  slab(middle, each * 1.42, 0.1, [wide, each * 0.8, 0.2], DARK_GLASS);
  slab(middle, each * 0.93, 0.16, [wide, each * 0.17, 0.3], beige);
  const pillars = Math.round(wide / 6);
  for (let k = 0; k <= pillars; k++) slab(start + 0.45 + (k * (wide - 0.9)) / pillars, from / 2, 0.22, [0.9, from, 0.44], 0x151517);

  slab(middle, (from + to) / 2, JUT / 2, [wide, to - from, JUT], beige);
  const [low, high] = [from + 1.35, to - 0.8];
  slab(middle, (low + high) / 2, JUT, [wide - 0.5, high - low, 0.06], 0xc6cbcb);
  const lines = Math.round(wide / 1.25);
  for (let k = 1; k < lines; k++) slab(start + (k * wide) / lines, (low + high) / 2, JUT + 0.02, [0.05, high - low, 0.05], 0x6c7172);
  for (const k of [1, 2]) slab(middle, low + (k * (high - low)) / 3, JUT + 0.02, [wide - 0.5, 0.05, 0.05], 0x6c7172);

  slab(middle, (to + top) / 2, 0.12, [wide, top - to, 0.24], BLUE_GLASS);
  const rows = Math.round((top - to) / 1.2);
  for (let k = 1; k < lines; k++) slab(start + (k * wide) / lines, (to + top) / 2, 0.25, [0.06, top - to, 0.05], 0x222a35);
  for (let k = 1; k < rows; k++) slab(middle, to + (k * (top - to)) / rows, 0.25, [wide, 0.05, 0.05], 0x222a35);
  slab(middle, top + 0.1, 0.1, [wide, 0.3, 0.5], beige);
  // Two upright beige bands near the far end.
  if (!first) for (const s of [2.2, 5.4]) slab(towardOther ? s : end - s, (to + top) / 2 + 0.4, 0.3, [0.5, top - to + 1.4, 0.4], beige);
}

/** A dark roof that reaches far over the street on wooden arms, and one long stone balcony over the arches below. */
function eaves(front: Front, { height }: Building, { trim }: Facade, wall: Wall) {
  const { slab } = tools(front, wall);
  const [middle, stone] = [wall.length / 2, toNumber(trim)];
  slab(middle, height + 0.1, 0.55, [wall.length + 2.2, 0.16, 1.5], 0x2e2620, 0.16);
  const arms = Math.round(wall.length / 1.1);
  for (let k = 0; k <= arms; k++) slab(0.1 + (k * (wall.length - 0.2)) / arms, height - 0.12, 0.5, [0.12, 0.2, 1.1], 0x4a3a2c);
  const floor = height / 6;
  slab(middle, floor + 0.2, 0.42, [wall.length, 0.18, 0.85], stone);
  slab(middle, floor + 0.68, 0.8, [wall.length, 0.8, 0.12], shade(stone, 0.94));
}

/** The QNB building ends in a narrow side with a bay window over four floors, and another one just around the corner. */
function qnb(front: Front, building: Building, { trim, shutter }: Facade, wall: Wall) {
  const tip = wall.normal[0] < -0.8;
  if (!tip && wall.normal[1] < 0.8) return;
  const { slab } = tools(front, wall);
  const [stone, wood, each] = [toNumber(trim), toNumber(shutter), building.height / 5];
  // The long wall starts or ends at the narrow side, which is in the west.
  const middle = tip ? wall.length / 2 : wall.dir[0] > 0 ? 2.4 : wall.length - 2.4;
  const top = each * (tip ? 4 : 5) - 0.3;
  slab(middle, (each + top) / 2 + 0.15, 0.5, [2.3, top - each - 0.3, 1], stone);
  slab(middle, (each + top) / 2 + 0.15, 0.3, [3.5, top - each - 0.3, 0.6], shade(stone, 0.95));
  slab(middle, each + 0.05, 0.3, [2.4, 0.5, 0.6], shade(stone, 0.88));
  slab(middle, top + 0.1, 0.5, [3.7, 0.22, 1.15], shade(stone, 0.92));
  for (let floor = 1; floor * each < top - 1; floor++) {
    const y = floor * each;
    if (floor > 1) slab(middle, y + 0.1, 0.52, [3.6, 0.2, 1.1], shade(stone, 0.92));
    slab(middle, y + 2.05, 1, [1.45, 2.1, 0.1], wood);
    for (const s of [-1, 1]) slab(middle + s * 1.45, y + 2.05, 0.6, [0.34, 2.1, 0.1], wood);
    for (let k = 1; k < 9; k++) slab(middle, y + 1 + k * 0.23, 1.055, [1.4, 0.04, 0.02], shade(wood, 0.7));
  }
}

/**
 * The part of Metro Cinema's building beside the cinema, in street photos 9, 11 and 13: two long rows of dark windows under thin
 * ledges, and at the end a wall with upright panels. How wide each part is, is a guess, because the wall is longer in the photos.
 */
function metroRows(front: Front, building: Building) {
  const { slab } = tools(front, metroCorner(building).front);
  const { length } = metroCorner(building).front;
  // The rows go on behind the cinema's tall sign.
  const [from, to, end] = [6.3, length - FRONT + 1.9, 4.5];
  const [middle, wide] = [(from + to) / 2, to - from];
  const panes = Math.round(wide / 0.85);
  for (const low of [4.95, 8.95]) {
    const tall = 2.3;
    slab(middle, low + tall / 2, 0.08, [wide, tall, 0.12], DARK_GLASS);
    for (let i = 0; i <= panes; i++) slab(from + (i * wide) / panes, low + tall / 2, 0.12, [0.2, tall - 0.02, 0.22], FRAMES);
    for (const up of [low + 0.05, low + tall * 0.55]) slab(middle, up, 0.13, [wide - 0.05, 0.1, 0.1], FRAMES);
    // The ledge over the row keeps the sun off.
    // It stops before the letters on the side of the tall sign.
    const stop = length - FRONT + 1.6;
    slab((from - 0.3 + stop) / 2, low + tall + 0.08, 0.3, [stop - from + 0.3, 0.16, 0.62], LEDGE);
  }
  // Over the shops, along the whole wall.
  slab((length - FRONT) / 2, 4.1, 0.34, [length - FRONT, 0.16, 0.66], LEDGE);
  // Plain stone around the rows, over the molding and what is painted on the wall for other windows. Then panels.
  slab((to + end) / 2, 7.75, 0.05, [to - end - 0.02, 7.1, 0.14], LEDGE);
  slab(end / 2, 7.1, 0.05, [end - 0.04, 5.6, 0.14], shade(LEDGE, 0.94));
  for (let i = 0; i <= 5; i++) slab(0.12 + (i * (end - 0.24)) / 5, 7.1, 0.12, [0.16, 5.58, 0.16], LEDGE);
  slab(end / 2, 9.98, 0.24, [end + 0.1, 0.16, 0.5], LEDGE);
  slab(end / 2, 10.68, 0.05, [end - 0.04, 1.24, 0.14], LEDGE);
}
const KFC = 'gen/way/178125339/2/r/10';
/** KFC has four of its building's bays, at the end beside Baskin Robbins. */
const kfcWide = (length: number) => (length / bayCount(length)) * 4;
/** KFC's front in street photo 3: grey metal, and red bands on the top floor. Its logo stays out. */
function kfc(front: Front, building: Building) {
  const wall = tramSide(building);
  const { slab } = tools(front, wall);
  const [wide, grey, red] = [kfcWide(wall.length), 0x55585c, 0xb3202e];
  const [low, high] = [7.95, building.height + 0.45];
  slab(wide / 2, (low + high) / 2, 0.16, [wide, high - low, 0.36], grey);
  slab(wide / 2, low, 0.3, [wide + 0.06, 0.2, 0.64], shade(grey, 0.8));
  // From the far end: one wide red field, and then bands that get narrower.
  for (const [from, to] of [[7.6, wide - 0.06], [6.45, 7.3], [5.45, 6.15], [4.65, 5.15], [4.05, 4.35]] as const) slab((from + to) / 2, (low + high) / 2 + 0.12, 0.36, [to - from, high - low - 0.3, 0.12], red);
  // The pillar in the middle stops for the sign.
  for (const [from, to] of [[0, 2.95], [3.95, low]] as const) slab(wide / 2, (from + to) / 2, 0.14, [0.6, to - from, 0.3], grey);
  // The building's own corner, beside the old cinema.
  slab(0.1, high / 2, 0.1, [0.34, high - 0.02, 0.3], grey);
  slab(wide / 2, 2.98, 0.24, [wide - 0.3, 0.12, 0.5], red);
}
/** Air conditioners hang under windows, and the street side of Metro Cinema's building has no single windows left. Neither does KFC's front. */
export function withoutLoose<F extends Pick<Front, 'parts'>>(building: Building, front: F): F {
  if (building.id !== METRO && building.id !== KFC) return front;
  const { a, dir, normal, length } = building.id === METRO ? metroCorner(building).front : tramSide(building);
  const reach = building.id === METRO ? length : kfcWide(length);
  const onWall = ([x, , z]: Box['at']) => Math.abs((x - a[0]) * normal[0] + (z - a[1]) * normal[1]) < 0.5 && (x - a[0]) * dir[0] + (z - a[1]) * dir[1] < reach;
  return { ...front, parts: front.parts.filter((p) => p.kind !== 'cooler' || !onWall(p.at)) };
}
const LEDGE = 0xe6dabb;
const FRAMES = 0x63686b;

/** Thin upright ribs between the windows. */
function fins(front: Front, { height }: Building, { trim }: Facade, wall: Wall) {
  const { slab } = tools(front, wall);
  const bays = Math.max(1, Math.round(wall.length / 3.4));
  for (let i = 0; i <= bays; i++) {
    slab((i * wall.length) / bays, height / 2 + 2.4, 0.12, [0.22, height - 3.6, 0.3], shade(toNumber(trim), 1.04));
  }
}

/** The grey-blue of the Cecil's arches. */
const STONE = 0xbcc6c8;
const WRAP = 0.95;
const TILES = 0xa4513c;
const IRON = 0x1f2122;
const DARK_GLASS = 0x252b31;
const BLUE_GLASS = 0x44546b;
const GOLD = 0xb08d3e;
/** Red, white and black, then plain hotel flags. Each is a stack of stripes. */
const FLAGS = [[0xb3202a, 0xf2f0ea, 0x17181a], [0x6f9fd0, 0x6f9fd0, 0xd9c23c], [0x2a2c4a, 0x2a2c4a, 0x2a2c4a], [0xece9e2, 0xece9e2, 0xece9e2]];

/** The Cecil's wall toward the square. */
const squareSide = (outer: Pt[]): Wall =>
  wallsOf({ id: CECIL, outer } as Building, []).reduce((best, w) => (w.normal[0] > best.normal[0] ? w : best));
/** The door stands two bays from the south end. */
const doorAlong = ({ dir, length }: Wall, bay: number) => (dir[1] < 0 ? 2 * bay : length - 2 * bay);

/** Lettering seen in the photos. */
export function landmarkSigns({ buildings }: Pick<Area, 'buildings'>, bay = 3.4): Label[] {
  const sign = (wall: Wall, along: number, up: number, out = 0.14) => ({
    kind: 'shop' as const, turn: wall.turn,
    at: [wall.a[0] + wall.dir[0] * along + wall.normal[0] * out, up, wall.a[1] + wall.dir[1] * along + wall.normal[1] * out] as Label['at'],
  });
  return buildings.flatMap((building): Label[] => {
    if (building.id === FEITER) return feiterSigns([building]);
    if (building.id === AMIR) return amirSigns([building]);
    if (building.id === STRAND) return strandSigns(building);
    if (building.id === K_TRAVEL) {
      // On the balconies two floors above هنكوك.
      const wall = wallsOf(building, []).reduce((best, w) => (w.normal[1] < best.normal[1] ? w : best));
      const along = wall.dir[0] < 0 ? wall.length * 0.667 : wall.length * 0.333;
      return [{ ...sign(wall, along, (building.height / 5) * 2 + 0.6, 1), id: 'sign/k-travel', name: 'K Travel', size: 0.6, maxWidth: 6 }];
    }
    if (building.id === TRIOMPHE) {
      // On the top floor, over the tram street to the south.
      const wall = wallsOf(building, []).reduce((best, w) => (w.normal[1] > best.normal[1] ? w : best));
      const bays = bayCount(wall.length, bay);
      return [{ ...sign(wall, ((Math.floor(bays / 2) + 0.5) * wall.length) / bays, (building.height * 5.9) / 6, 0.3), id: 'sign/triomphe', name: 'Triomphe Hotel', size: 0.6, maxWidth: 5 }];
    }
    if (building.id === METROPOLE) {
      // Along the whole side on Safia Zaghloul Street, and over the door in the round corner.
      const { safia, corner } = metropoleWalls([building])!;
      return [
        { ...sign(safia, safia.length / 2, 3.48), id: TRIANON_SIDE.id, name: TRIANON_SIDE.name, size: 0.52, maxWidth: safia.length - 0.41 },
        { ...sign(corner, corner.length / 2, 3.17, 0.03), id: TRIANON_CORNER, name: 'تريانون', size: 0.42, maxWidth: 1.8 },
      ];
    }
    if (building.id === CECIL) {
      const wall = squareSide(building.outer);
      const along = doorAlong(wall, wall.length / bayCount(wall.length, bay));
      return [{ ...sign(wall, along, 2.42), id: 'sign/cecil', name: 'Cecil Hotel', size: 0.4, maxWidth: 2.1 }];
    }
    if (building.id === ALEXA[0]) {
      const wall = alexaStreet(building);
      return [{ ...sign(wall, wall.length / 2, (building.height / 10) * 2 + 0.28, JUT + 0.06), id: 'sign/alexa-tower', name: 'ALEXA TOWER', size: 1.15, maxWidth: 11 }];
    }
    if (building.id === OMAR) {
      // Big blue letters over four windows of the low row.
      const wall = tramSide(building);
      const each = wall.length / bayCount(wall.length);
      return [{ ...sign(wall, each * 4, 3.48), id: OMAR_SIGN.id, name: OMAR_SIGN.name, size: 0.8, maxWidth: each * 4 - 0.41 }];
    }
    return [];
  });
}
/** The name over the corner door. It is not another shop. */
export const TRIANON_CORNER = 'sign/trianon-corner';
/** Trianon's second side. OSM has the café as one point. */
export const TRIANON_SIDE = { id: 'sign/trianon', name: 'Trianon', kind: 'cafe', at: [67.4, -56.2] as Pt };
/** What the sign on Omar Effendi's tram side belongs to. OSM has the shop's name on the other side only. */
export const OMAR_SIGN = { id: 'sign/omar-effendi', name: 'OMAR EFFENDI', kind: 'houseware', at: [7.3, -29] as Pt };

/** Cecil Hotel: a block on every corner, and between them a columned top floor under a red tile roof. */
function cecil(front: Front, { height, outer }: Building, facade: Facade, wall: Wall) {
  const { slab, add } = tools(front, wall);
  const { length } = wall;
  const [paint, trim] = [toNumber(facade.wall), toNumber(facade.trim)];
  const each = height / 6;
  const top = height - each;
  const bays = bayCount(length, facade.bay);
  const CORNER = length / bays;

  for (const [start, end] of [[0, CORNER], [length - CORNER, length]] as const) {
    const middle = (start + end) / 2;
    slab(middle, height + 0.95, -0.3, [CORNER, 1.9, 0.6], paint);
    slab(middle, height + 1.75, 0.08, [CORNER + 0.2, 0.16, 0.34], trim);
    const crests = 6;
    for (let k = 0; k < crests; k++) add('crest', start + ((k + 0.5) * CORNER) / crests, height + 1.85, 0.05, [CORNER / crests, 1.15, 1], trim);
    // A stone band around the big arch of the top window.
    slab(middle, top - 0.05, 0.05, [CORNER, 0.12, 0.14], trim);
    add('pointed', middle, top + 0.1, 0, [2.9, each * 0.92, 1], STONE);
    // Narrow windows on the inner side of the block.
    const slit = middle + (start ? -1 : 1) * CORNER * 0.38;
    for (let floor = 2; floor < 6; floor++) {
      slab(slit, (floor + 0.5) * each, 0.03, [0.62, 1.75, 0.08], trim);
      slab(slit, (floor + 0.5) * each, 0.05, [0.4, 1.5, 0.08], 0x2a3438);
    }
    // One long balcony goes around the corner on the second floor.
    const wrap = [start ? start + 0.3 : -WRAP, start ? length + WRAP : end - 0.3] as const;
    const [across, long] = [(wrap[0] + wrap[1]) / 2, wrap[1] - wrap[0]];
    slab(across, each * 2 + 0.06, WRAP / 2, [long, 0.16, WRAP], trim);
    for (let k = 0; k < Math.round(long); k++) add('balusters', wrap[0] + ((k + 0.5) * long) / Math.round(long), each * 2 + 0.14, WRAP - 0.08, [long / Math.round(long), 1, 1], trim);
    for (let k = 0; k < 5; k++) add('bracket', start + 0.4 + (k * (CORNER - 0.8)) / 4, each * 2, 0, [1.4, 0.95, WRAP * 0.9], trim);
  }
  // Below the columns every window stands in a big pointed arch, with a stone disc between two arches.
  for (let i = 1; i < bays - 1; i++) add('pointed', (i + 0.5) * CORNER, top - each + 0.1, 0, [3.3, each * 0.96, 1], STONE);
  for (let i = 1; i < bays; i++) add('roundel', i * CORNER, top - 0.75, 0, [0.62, 0.62, 1], STONE);
  // Pairs of narrow pointed windows at the street.
  for (let i = 0; i < bays; i++) for (const s of [-1, 1]) add('pointed', (i + 0.5) * CORNER + s * 0.42, each * 0.18, 0.02, [0.84, each * 0.72, 1], STONE);

  const span = length - CORNER * 2;
  slab(length / 2, height - 0.42, 0.62, [span, 0.12, 1.5], TILES, 0.42);
  for (let k = 0; k < Math.floor(span / 0.5); k++) {
    slab(CORNER + (k + 0.5) * 0.5, height - 0.36, 0.62, [0.1, 0.1, 1.5], shade(TILES, 0.84), 0.42);
  }
  const groups = bays - 2;
  for (let g = 0; g <= groups; g++) {
    for (const by of [-0.42, 0, 0.42]) {
      const along = CORNER + (g * span) / groups + by;
      if (along > CORNER && along < length - CORNER) add('column', along, top + 1, 0.86, [0.2, each - 1.65, 0.2], trim);
    }
  }
  slab(length / 2, top + 0.92, 0.86, [span, 0.16, 0.3], trim);

  // Grooves in the lower two floors, like big stone blocks.
  for (let y = 0.75; y < each * 2 - 0.2; y += 0.62) slab(length / 2, y, 0.004, [length, 0.035, 0.02], shade(paint, 0.78));

  // The entrance is on the side that faces the square, two windows from its south end.
  if (squareSide(outer).seed !== wallsOf({ id: CECIL, outer } as Building, []).find((w) => w.a === wall.a)?.seed) return;
  const door = doorAlong(wall, CORNER);
  slab(door, 1.75, 0.06, [3.1, 3.5, 0.16], trim);
  slab(door, 1.65, 0.1, [2.5, 3.3, 0.14], 0x1a1614);
  add('pointed', door, 0, 0.06, [3.3, 3.75, 1.3], STONE);
  for (const s of [-1, 1]) {
    slab(door + s * 0.05, 1.05, 0.19, [0.03, 1.2, 0.04], GOLD);
    slab(door + s * 1.7, 2.75, 0.55, [0.34, 0.75, 0.34], IRON);
    slab(door + s * 1.7, 2.75, 0.55, [0.24, 0.5, 0.38], 0xd9c48a);
    for (const k of [1, 2]) slab(door + s * k * 2.6, 3.35, 0.75, [0.08, 0.1, 1.5], IRON, -0.5);
  }
  slab(door, 3.84, 1.25, [11, 0.1, 2.5], IRON);
  slab(door, 3.96, 2.48, [11.1, 0.42, 0.08], IRON);
  for (let k = 0; k < 11; k++) slab(door + k - 5, 3.96, 2.53, [0.26, 0.2, 0.03], GOLD);
  FLAGS.forEach((stripes, i) => {
    const along = door - 2.4 + i * 1.6;
    slab(along, 5.7, 1.35, [0.05, 0.05, 2.5], 0xc9c9c4, -0.75);
    stripes.forEach((color, k) => slab(along, 6.1 - k * 0.4, 1.95 - k * 0.06, [0.03, 0.42, 0.95], color));
  });
}
