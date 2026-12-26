import { type Facade, shade, toNumber } from '../shared/facades.ts';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import type { Box } from './details.ts';
import type { Dressed } from './geometry/buildings.ts';
import type { Front, Part } from './kit/front.ts';
import { bayCount } from './kit/layout.ts';
import type { Label } from './labels.ts';
import { type Wall, wallsOf } from './walls.ts';

type Building = Area['buildings'][number];

const CECIL = 'way/110658142';
const TOWER = 'way/1284300574';
const OMAR = 'way/263558577';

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
  if (building.id === TOWER) for (const wall of wallsOf(building, [])) fins(front, building, facade, wall);
  return front;
}

function tools({ boxes, parts }: Front, { a, dir, normal, turn }: Wall) {
  const place = (along: number, up: number, out: number): Box['at'] => [
    a[0] + dir[0] * along + normal[0] * out, up, a[1] + dir[1] * along + normal[1] * out,
  ];
  return {
    slab: (along: number, up: number, out: number, size: Box['size'], color: number, tilt = 0) =>
      boxes.push({ at: place(along, up, out), size, turn, color, tilt }),
    add: (kind: Part['kind'], along: number, up: number, out: number, scale: Part['scale'], color: number) =>
      parts.push({ kind, at: place(along, up, out), scale, turn, color }),
  };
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
  const sign = (wall: Wall, along: number, up: number) => ({
    kind: 'shop' as const, turn: wall.turn,
    at: [wall.a[0] + wall.dir[0] * along + wall.normal[0] * 0.14, up, wall.a[1] + wall.dir[1] * along + wall.normal[1] * 0.14] as Label['at'],
  });
  return buildings.flatMap((building): Label[] => {
    if (building.id === CECIL) {
      const wall = squareSide(building.outer);
      const along = doorAlong(wall, wall.length / bayCount(wall.length, bay));
      return [{ ...sign(wall, along, 2.42), id: 'sign/cecil', name: 'Cecil Hotel', size: 0.4, maxWidth: 2.1 }];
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
