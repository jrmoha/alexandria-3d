import type { Facade } from '../../shared/facades.ts';
import type { Pt } from '../../shared/geometry.ts';
import { pick } from '../../shared/hash.ts';
import { type Wall, windowState } from '../walls.ts';
import { bayCount, shutterAt, windowOf } from './layout.ts';
import { frontByRule } from './rule.ts';
import { firstNumber, wallNumber } from './streets.ts';

/**
 * The fronts on the streets in streets.ts that use the building kit from public/kit. Six on Saad Zaghloul Street are described here, from the photos
 * listed in docs/reference/kit.md. The others follow the rule in rule.ts. Small differences between windows are by rule too.
 */

/** A piece of the kit. `kind` is part/kind, as in the files. */
export type Piece = {
  kind: PieceKind;
  at: [x: number, y: number, z: number];
  scale: [across: number, up: number, out: number];
  turn: number;
  /** Paints the surfaces that aren't always the same color. */
  color: number;
};
export type PieceKind =
  | 'iron-balcony/long' | 'iron-balcony/short' | 'iron-balcony/single' | 'stone-balcony/curved' | 'stone-balcony/straight'
  | 'shutters/closed' | 'shutters/half-open' | 'shutters/open' | 'shutters/folding-closed' | 'shutters/folding-open'
  | 'arch-head/plain' | 'flat-head/plain' | 'triangle-head/plain' | 'cornice/plain' | 'cornice/blocks'
  | 'door/plain' | 'shopfront/no-sign' | 'air-conditioner/outdoor' | 'air-conditioner/window';

export type Head = 'arch' | 'flat' | 'triangle' | 'ledge' | 'none';
/** `own` is a balcony that the kit doesn't have, made of the old small parts. */
export type Balcony = { kind: Extract<PieceKind, `${string}-balcony/${string}`> | 'own'; first: number; count: number; width: number };
export type StreetFront = {
  /** Balconies in the order of the street, from the pharmacy's end, or from the wall's start. */
  balconies: Balcony[];
  /** The lowest floor with balconies. */
  from: number;
  /** What sits above a window, on each floor from the first one up. The last one repeats. */
  heads: { single: Head; block: Head }[];
  /** Nothing means that the front has another kind of roof edge. */
  cornice: 'plain' | 'blocks' | null;
  /** Shutters in other colors than the usual one, as some tenants have. */
  shutters: number[];
  /** Flat pillars, as the number of windows before each one. */
  pillars: number[];
  /** The paint of the house door and of closed shops. On the six houses, roller doors have colors from the photos. No photo shows a house door clearly. */
  door: number;
  roller: number;
  /** How worn the wall is, compared to the wear of its facade. That one is in data/facades.json, or made up from the building's id. */
  wet: number;
  /** How far its pillars or ribs stand out from the wall. Cables pass in front of them. */
  proud: number;
  /** A part that one tenant painted, with its own shutters. `around` means the whole floor, so its paint goes on around the corner. */
  tenant?: { first: number; count: number; floor: number; wall: number; shutter?: number; around?: boolean };
  /** Of 100 places for an AC unit, how many have one. */
  cooled: number;
  /** Whether windows count from the wall's start, and not along the street. */
  fromWall?: boolean;
};

const HOUSE: StreetFront = { balconies: [], from: 1, heads: [{ single: 'flat', block: 'flat' }], cornice: 'plain', shutters: [], pillars: [], door: 0x5d4030, roller: 0x605d58, cooled: 18, wet: 1, proud: 0 };
const block = (first: number, width: number): Balcony => ({ kind: 'iron-balcony/long', first, count: 3, width });
const FRONTS: Record<string, StreetFront> = {
  // Number 47. No photo shows the last four windows, so a third block there is possible but not proven.
  'way/1275993677': {
    ...HOUSE, balconies: [block(1, 9.6), block(6, 9.6)], shutters: [0x565b5e, 0x2f3f40, 0x648889],
    heads: [{ single: 'arch', block: 'flat' }, { single: 'flat', block: 'flat' }, { single: 'ledge', block: 'ledge' }],
    // White around the balcony over ابو الاولاد and هيلتون, with green shutters, as in photo 04. Both are warmer than measured there, because they turn blue in the shade.
    tenant: { first: 6, count: 3, floor: 1, wall: 0xccc3b2, shutter: 0x2b4133 },
  },
  // The corner pharmacy. The map's front is narrower than the real one, so its block has two windows and not three.
  // The real second floor has one triangle, over the middle window. Here both middle windows get one.
  'gen/way/29230136/9/r/4': {
    ...HOUSE, balconies: [{ kind: 'iron-balcony/short', first: 1, count: 2, width: 6.6 }], from: 2, door: 0x33453a, roller: 0x8c8274,
    // The whole first floor is painted lighter than the floors above, as in photo 07.
    tenant: { first: 0, count: 4, floor: 1, wall: 0xe0dad1, around: true },
    heads: [{ single: 'flat', block: 'triangle' }, { single: 'flat', block: 'triangle' }, { single: 'none', block: 'none' }],
  },
  // The house beside Premark.s. Only seen from the side: iron balconies on two floors, and more worn than Premark.s. The rest is the map's own.
  'way/1275993679': { ...HOUSE, balconies: [block(1, 10)], from: 2, roller: 0x303641, wet: 1.8, heads: [{ single: 'flat', block: 'flat' }, { single: 'none', block: 'none' }], cornice: null },
  // Premark.s: one long balcony per floor, past the two middle windows. It is made of two pieces whose edges overlap.
  'way/1050646529': {
    ...HOUSE, balconies: [{ kind: 'stone-balcony/straight', first: 2, count: 2, width: 6 }],
    heads: [{ single: 'ledge', block: 'ledge' }], cornice: 'blocks',
  },
  // Dar Al Maaref: two curved balconies side by side, a pillar, and a straight one. Photo 03 shows only this end of the
  // first floor. The other end mirrors it, and the floors above repeat it.
  'way/1050646528': {
    ...HOUSE, heads: [{ single: 'none', block: 'none' }], pillars: [0, 2, 6, 8], proud: 0.14, door: 0x4a3a2c,
    balconies: [
      ...[0, 1, 6, 7].map((first): Balcony => ({ kind: 'stone-balcony/curved', first, count: 1, width: 1.7 })),
      ...[2, 5].map((first): Balcony => ({ kind: 'stone-balcony/straight', first, count: 1, width: 2.7 })),
    ],
  },
  // The tower at number 43 has no shutters, balconies or cornices. Its ribs are in landmarks.ts.
  'way/1284300574': { ...HOUSE, heads: [{ single: 'none', block: 'none' }], cornice: null, door: 0x4b5154, cooled: 34, proud: 0.28 },
};

type Side = Pick<Wall, 'a' | 'dir' | 'normal' | 'length'>;
const SIX = Object.keys(FRONTS);
/** A number for every wall, so that no two share a stain. */
export const houseNumber = (id: string, wall: Side) => (FRONTS[id] && amongSix(wall) ? SIX.indexOf(id) : SIX.length + wallNumber(id, wall));

/** The part with the six houses, from the corner pharmacy to the end of the Dar Al Maaref building. */
const STREET: [Pt, Pt] = [[-95, 144], [-34, 80]];
const LENGTH = Math.hypot(STREET[1][0] - STREET[0][0], STREET[1][1] - STREET[0][1]);
const ALONG: Pt = [(STREET[1][0] - STREET[0][0]) / LENGTH, (STREET[1][1] - STREET[0][1]) / LENGTH];
/** Walls farther from the middle of the street look at another one. */
const HALF_STREET = 12;

/** Whether a wall looks at the part of the street with the six houses. */
function amongSix({ a, dir, normal, length }: Side): boolean {
  const [x, z] = [a[0] + (dir[0] * length) / 2 - STREET[0][0], a[1] + (dir[1] * length) / 2 - STREET[0][1]];
  const off = x * -ALONG[1] + z * ALONG[0];
  const facing = normal[0] * -ALONG[1] + normal[1] * ALONG[0];
  return Math.abs(off) < HALF_STREET && facing * off < 0 && Math.abs(facing) > 0.98;
}

/** The rounded corners of Le Metropole are 2.9 and 3 m wide. */
const NARROWEST = 2.9;

/** What a wall gets from the kit, or nothing if it isn't on a street that has it. */
export function streetFront(id: string, facade: Facade, wall: Side): StreetFront | null {
  if (wall.length < NARROWEST) return null;
  const front = FRONTS[id];
  if (front && amongSix(wall)) return front;
  if (wallNumber(id, wall) < 0) return null;
  const byRule = frontByRule(id, facade, wall.length, firstNumber(id));
  if (!front) return byRule;
  // Around the corner the house stays the same one.
  const { heads, cornice, shutters, door, roller, cooled, wet, tenant } = front;
  // Ribs go on around it too, and cables pass in front of them.
  const proud = Math.max(byRule.proud, front.proud);
  return { ...byRule, heads, cornice, shutters, door, roller, cooled, wet, proud, ...(tenant?.around && { tenant: { ...tenant, first: 0, count: bayCount(wall.length, facade.bay) } }) };
}

/** Balconies stand this far above the ledge of their floor, so the brackets end above the shop signs. */
const LIFT = { iron: 0.63, stone: 0.46 };
const OPENING = { wide: 1.25, high: 2.2 };
const WIDE = { long: 9.6, short: 7.5, curved: 1.7, straight: 3, single: 2.8 };
const AC = 0xffffff;
/** How dark it is between the slats of a closed leaf, compared to its paint. Darker makes thin gaps flicker. */
const GAPS = 0.6;

type Place = (along: number, up: number, out: number) => Piece['at'];
export type Dress = {
  id: string; wall: Wall; facade: Facade; front: StreetFront; bays: number; floors: number; each: number;
  /** Whether a shop of two floors covers this bay of the first floor. */
  hidden: (floor: number, bay: number) => boolean;
  /** Draws a balcony from the old small parts, if the kit has none for it or someone made a room of it. Gives its height, and whether it is a room. */
  drawn: (kind: Balcony['kind'], middle: number, width: number, up: number, floor: number) => { up: number; room: boolean } | null;
  colors: { trim: number; wood: number };
  place: Place;
  tint: (color: number, by: number) => number;
};
export type StreetWork = {
  pieces: Piece[];
  /** Plain window frames, from the old small parts. */
  frames: { along: number; up: number; wide: number; tall: number; round: boolean }[];
  /** Plain boxes in the trim color or their own: ledges over windows, flat pillars, and the shade behind closed shutters. */
  blocks: { along: number; up: number; out: number; size: [across: number, up: number, out: number]; color?: number }[];
  /** Shade under the balconies. */
  shades: { from: number; to: number; up: number }[];
  /** Where rain marks start, for wear.ts. */
  windows: { along: number; up: number; wide: number }[];
  units: { along: number; up: number }[];
  /** Parts of the first floor behind a shop two floors tall. */
  covered: { from: number; to: number }[];
  tenant: { from: number; to: number; floor: number; color: number } | null;
  /** Balconies on the first floor that became a room. */
  rooms: { from: number; to: number }[];
};

const PALE = 0xa3a59c;
/** Paint that is on its way to pale grey. */
const faded = (color: number, much: number) =>
  [16, 8, 0].reduce((sum, bit) => sum + (Math.round(((color >> bit) & 255) * (1 - much) + ((PALE >> bit) & 255) * much) << bit), 0);

/** Everything above the shops. */
export function dressStreet({ id, wall, facade, front, bays, floors, each, hidden, drawn, colors, place, tint }: Dress): StreetWork {
  const work: StreetWork = { pieces: [], frames: [], blocks: [], shades: [], windows: [], units: [], covered: [], tenant: null, rooms: [] };
  const bay = wall.length / bays;
  const { half, low, high } = windowOf(facade);
  const wide = half * 2 * bay;
  const tall = (high - low) * each;
  const plain = facade.windows === 'wide';
  const add = (kind: PieceKind, along: number, up: number, out: number, scale: Piece['scale'], color: number) =>
    work.pieces.push({ kind, at: place(along, up, out), scale, turn: wall.turn, color });
  // Bays count from the wall's start, and the photos from the pharmacy's end.
  const forward = front.fromWall || wall.dir[0] * ALONG[0] + wall.dir[1] * ALONG[1] > 0;
  const balconies = front.balconies.map((b) => ({ ...b, first: forward ? b.first : bays - b.first - b.count }));
  const tenant = front.tenant && { ...front.tenant, first: forward ? front.tenant.first : bays - front.tenant.first - front.tenant.count };
  if (tenant) work.tenant = { from: tenant.first * bay - 0.35, to: (tenant.first + tenant.count) * bay + 0.35, floor: tenant.floor, color: tenant.wall };
  const pillars = front.pillars.map((n) => (forward ? n : bays - n));

  for (let floor = 1; floor < floors; floor++) {
    const heads = front.heads[Math.min(floor, front.heads.length) - 1]!;
    const up = (floor + low) * each;
    const over = balconies.filter((b) => floor >= front.from && !Array.from({ length: b.count }, (_, i) => hidden(floor, b.first + i)).includes(true));
    /** Windows inside a balcony that became a room. */
    const inRoom = Array.from({ length: bays }, () => false);
    for (const { kind, first, count, width } of over) {
      const middle = (first + count / 2) * bay;
      const y = floor * each + (kind.startsWith('stone') ? LIFT.stone : LIFT.iron);
      const old = drawn(kind, middle, width, y, floor);
      if (old) {
        work.shades.push({ from: middle - width / 2, to: middle + width / 2, up: old.up - 0.02 });
        if (old.room) inRoom.fill(true, first, first + count);
        if (old.room && floor === 1) work.rooms.push({ from: middle - width / 2, to: middle + width / 2 });
        continue;
      }
      if (kind === 'own') continue;
      const own = WIDE[kind.slice(kind.indexOf('/') + 1) as keyof typeof WIDE];
      // Longer ones are made of pieces side by side, so that nothing is stretched.
      const parts = Math.max(1, Math.round(width / own));
      for (let k = 0; k < parts; k++) add(kind, middle + ((k + 0.5) / parts - 0.5) * width, y, 0, [width / parts / own, 1, 1], colors.trim);
      work.shades.push({ from: middle - width / 2, to: middle + width / 2, up: y - 0.12 });
    }
    // What stands beside each window: its open leaves, or a balcony.
    const busy = Array.from({ length: bays }, () => false);
    for (let i = 0; i < bays; i++) {
      if (hidden(floor, i)) {
        work.covered.push({ from: i * bay, to: (i + 1) * bay });
        busy[i] = true;
        continue;
      }
      const middle = (i + 0.5) * bay;
      const key = `${id}/${wall.seed}/${floor}/${i}`;
      const dice = pick(key, 'kit', 0, 99);
      const inBlock = balconies.some((b) => i >= b.first && i < b.first + b.count);
      const onBalcony = over.some((b) => i >= b.first && i < b.first + b.count);
      busy[i] = onBalcony;
      work.windows.push({ along: middle, up, wide });
      if (plain) continue;
      const round = facade.round.includes(floor);
      work.frames.push({ along: middle, up, wide, tall, round });
      // The kit has nothing for windows with a round top.
      if (round) continue;
      const head = inBlock ? heads.block : heads.single;
      const top = up + tall + 0.04;
      if (head === 'arch') add('arch-head/plain', middle, top, 0, [0.85, 0.66, 1], colors.trim);
      if (head === 'flat') add('flat-head/plain', middle, top, 0, [0.9, 1, 1], colors.trim);
      if (head === 'triangle') add('triangle-head/plain', middle, top + 0.04, 0, [0.9, 1, 1], colors.trim);
      if (head === 'ledge') work.blocks.push({ along: middle, up: top + 0.14, out: 0.1, size: [wide + 0.44, 0.15, 0.2] });

      // Leaves would go through the sides of the room.
      if (inRoom[i]) continue;
      const state = shutterAt(facade, windowState(i, floor, wall.seed));
      const other = front.shutters[Math.floor(dice / 14)];
      const theirs = tenant && floor === tenant.floor && i >= tenant.first && i < tenant.first + tenant.count ? tenant.shutter ?? null : null;
      const fresh = tint(theirs ?? other ?? colors.wood, 0.88 + pick(key, 'kit-shade', 0, 4) * 0.07);
      // Sun and salt turn paint pale and grey, more on worn houses.
      const wood = theirs ? fresh : faded(fresh, (pick(key, 'faded', 0, 60) / 100) * facade.wear);
      // Open leaves would go through the ends of a balcony that is hardly wider than its window.
      const narrow = over.some((b) => i >= b.first && i < b.first + b.count && b.width < wide * 2);
      const shutters: PieceKind | null = state === 'closed' ? (dice % 10 < 7 ? 'shutters/closed' : 'shutters/folding-closed')
        : state === 'open' ? (narrow ? 'shutters/folding-open' : dice % 10 < 5 ? 'shutters/open' : dice % 10 < 8 ? 'shutters/half-open' : 'shutters/folding-open') : null;
      // In front of the window's frame, which is 0.09 deep.
      if (shutters) add(shutters, middle, up, 0.06, [wide / OPENING.wide, tall / OPENING.high, 1], wood);
      const covered = shutters === 'shutters/half-open' ? 0.5 : shutters === 'shutters/closed' || shutters === 'shutters/folding-closed' ? 1 : 0;
      // A piece's own right is toward the wall's start, and that is the closed half.
      if (covered) work.blocks.push({ along: middle - ((1 - covered) * wide) / 2, up: up + tall / 2, out: 0.02, size: [wide * covered, tall, 0.05], color: tint(wood, GAPS) });
      if (shutters === 'shutters/open' || shutters === 'shutters/half-open') busy[i] = true;
      if (!shutters && !onBalcony && pick(key, 'window-unit', 0, 99) < front.cooled) {
        add('air-conditioner/window', middle, up + 0.05, 0, [1, 1, 1], AC);
        // One unit per window is enough.
        busy[i] = true;
      }
    }
    for (let i = 0; i < bays; i++) {
      if (busy[i] || pick(`${id}/${wall.seed}/${floor}/${i}`, 'outdoor-unit', 0, 99) >= front.cooled) continue;
      // Wide windows leave room only under them. Beside tall ones the unit hangs on the wall.
      const unit = plain ? { along: (i + 0.5) * bay, up: floor * each + 0.32 } : { along: (i + 1) * bay, up: floor * each + 1.1 };
      if (!plain && (i + 1 >= bays || busy[i + 1] || pillars.includes(i + 1))) continue;
      add('air-conditioner/outdoor', unit.along, unit.up, 0, [1, 1, 1], AC);
      work.units.push(unit);
    }
  }
  for (const i of pillars) {
    const along = Math.min(wall.length - 0.32, Math.max(0.32, i * bay));
    const start = (hidden(1, i - 1) || hidden(1, i) ? 2 : 1) * each + 0.1;
    const end = floors * each - 0.46;
    work.blocks.push({ along, up: (start + end) / 2, out: 0.04, size: [0.5, end - start, 0.12] });
    work.blocks.push({ along, up: start + 0.15, out: 0.06, size: [0.62, 0.3, 0.16] });
  }
  if (front.cornice) {
    const pieces = Math.round(wall.length);
    for (let k = 0; k < pieces; k++) {
      add(`cornice/${front.cornice}`, ((k + 0.5) * wall.length) / pieces, floors * each - 0.46, 0, [wall.length / pieces, 1, 1], colors.trim);
    }
  }
  return work;
}

/** The sidewalk is this high. */
const STEP = 0.1;

/** A made-up closed shop, or the door to the flats, for the ground floor. */
export function streetOpening(kind: 'closed' | 'entry', front: StreetFront, middle: number, wide: number, turn: number, place: Place): Piece {
  if (kind === 'entry') return { kind: 'door/plain', at: place(middle, STEP, 0), scale: [1, 1, 1], turn, color: front.door };
  return { kind: 'shopfront/no-sign', at: place(middle, STEP, 0), scale: [wide / 3.7, 1, 1], turn, color: front.roller };
}
/** The stone around a street door: half the door's width, and where the stone ends. */
export const DOOR = { half: 0.8, stone: 1.06, high: 2.8 + STEP };
