import { type Facade, shade, toNumber } from '../../shared/facades.ts';
import { distToLine, insideAny, type Pt } from '../../shared/geometry.ts';
import { hash, pick } from '../../shared/hash.ts';
import type { Area } from '../../shared/schema.ts';
import type { Box } from '../details.ts';
import type { Dressed } from '../geometry/buildings.ts';
import { AMIR_LATIN, amirSpace } from '../amirPlace.ts';
import { METRO, metroCorner } from '../cinemaPlace.ts';
import { TRIANON_CORNER } from '../landmarks.ts';
import { isCorner, METROPOLE, metropoleWalls } from '../metropolePlace.ts';
import { STRAND, STRAND_NAMES, strandSpace } from '../strandPlace.ts';
import { ADDA, ADDA_DOORS, addaDoors } from '../eastPlace.ts';
import { floorsOf, tallKey } from '../kit/front.ts';
import { bayCount, SHOP } from '../kit/layout.ts';
import { DOOR, type Piece, streetFront, streetOpening } from '../kit/street.ts';
import { type Label, signColors } from '../labels.ts';
import { ARCH, GATE, PASSAGE, PIER } from '../operaPlace.ts';
import { type Wall, wallsOf } from '../walls.ts';
import { REAL_SHOPS } from './real.ts';
import { ROOMS, shopKind, type ShopKind } from './kinds.ts';
import { dressWindows } from './outfits.ts';
import { panedFront } from './paned.ts';
import { slattedFront } from './slatted.ts';

/** Where a shop has a metal door: nowhere, in the middle between two display windows, or on both sides of one. */
export type Shutter = 'none' | 'middle' | 'sides';

export type Shop = {
  kind: ShopKind;
  /** The middle of the opening's lower edge, on the wall. */
  at: [x: number, y: number, z: number];
  size: [across: number, up: number];
  turn: number;
  color: string;
  /** 0 to 1, for small differences between shops of one kind. */
  seed: number;
  shutter: Shutter;
  /** What its figures wear, see outfits.ts. */
  look: number;
  /** Which colors its back wall has. Both floors of a shop have the same. */
  wall: number;
  /** The upper half of a shop two floors tall: only a display, without a door. */
  upper: boolean;
  /** One of several windows of a shop, right after its door in the list. It is drawn without a door too, and shows the same room. */
  part?: true;
};
/** `tall` has the bays with a shop of two floors. `bare` has the first bay of walls that are plain there, so that a rain pipe can reach the ground. */
export type Shopfronts = { shops: Shop[]; boxes: Box[]; tall: Set<string>; bare: Set<string>; pieces: Piece[] };

/** Made-up shops, only where OSM knows real ones nearby. Most have their metal door down. */
const UNNAMED: ShopKind[] = [
  'closed', 'closed', 'closed', 'closed', 'closed', 'clothes', 'clothes', 'shoes', 'gowns', 'bags', 'cases', 'food', 'homeware',
];
/** What the ground floor has where there are no shops. Nothing means a plain wall, if the wall has room for one. */
const QUIET = ['window', 'window', 'window', 'window', 'window', 'window', null, 'garage', 'closed'] as const;
/** Shorter walls have something in every bay. */
const PLAIN_FROM = 4;
/** A window at the street: its sill's height, and its size. */
const PANE = { up: 1.05, wide: 1.1, high: 1.6 } as const;
/** Half the width of a street door with its stone surround, as drawn in material.ts. */
const DOOR_HALF = 1.06;
const BASE = { high: 0.6, deep: 0.12 } as const;
const CLAD = ['#24402f', '#4a2c18', '#2d4a57', '#6b5d44', '#3a2a22', '#8a8d8c', '#1f2325', '#5c2220', '#d6d2c6', '#8d8577'];
const DOORS = ['#8b9296', '#7f8a8f', '#5f7f86', '#4f6f5c', '#8a7a62', '#6f7478', '#9a9c98'];

/** A shop makes its surroundings busy up to this far. */
const NEAR_SHOPS = 26;
/**
 * Banque Misr is drawn beside the cinema, away from its spot in OSM, see docs/reference/buildings.md. For its surroundings it still
 * counts where OSM has it: it is closed, and the made-up shops of other buildings shouldn't change because of it.
 */
const MOVED_BANK: { id: string; from: Pt } = { id: 'node/3053266391', from: [424.9, 310.4] };
/** The same for Santos, which has no front at the street any more, see strandPlace.ts. */
const MOVED_CAFE: Pt = [179.2, -50.9];
const PILLAR = 0.24;
const isRoom = (kind: ShopKind) => (ROOMS as readonly string[]).includes(kind);

/**
 * What photos show in a bay. Metro Cinema's building has closed doors beside its bank, in street photos 11 and 13: which of them is
 * the way in, is a guess. Le Metropole has plain wall beside Trianon, around the arched windows, the way in and the corner door of metropole.ts.
 * The closed cinema in strand.ts has no shops either.
 */
function photographed(building: Dressed['building'], wall: Wall, bay: number): ShopKind | 'wall' | null {
  if (building.id === METROPOLE) return isCorner(wall) || wall.seed === metropoleWalls([building])?.saad.seed ? 'wall' : null;
  if (building.id === STRAND) return 'wall';
  if (building.id !== METRO || wall.seed !== metroCorner(building).front.seed) return null;
  return bay === 1 ? 'entry' : 'closed';
}

type Unit = { first: number; count: number; kind: ShopKind; key: string; sign?: Label };

/** The entrances of landmarks that stand in front of the wall. A made-up front there would be cut in half. */
export function entrancesOf(building: Dressed['building']): { line: readonly Pt[]; half: number }[] {
  if (building.id === ADDA) return addaDoors({ buildings: [building] }).map((p) => ({ line: [p, p], half: ADDA_DOORS.wide / 2 }));
  return building.id === GATE ? [{ line: PASSAGE, half: ARCH.cut + PIER }] : [];
}

/** Doors, shop windows and the fronts around them, for every ground floor with open air in front of it. */
export function shopfronts(dressed: readonly Dressed[], signs: readonly Label[], places: Area['places']): Shopfronts {
  const byId = new Map(places.map((p) => [p.id, p]));
  const boards = signs.filter((s) => s.kind === 'shop');
  // Some places have a name more than once, and count as one.
  const crowd = boards.filter((b) => b.id !== AMIR_LATIN && b.id !== TRIANON_CORNER && !STRAND_NAMES.has(b.id)).map((b): Pt => (b.id === MOVED_BANK.id ? MOVED_BANK.from : [b.at[0], b.at[2]])).concat([MOVED_CAFE]);
  const taken = insideAny([...dressed.map((d) => d.building.outer), ...amirSpace(dressed)]);
  const columns = insideAny(strandSpace(dressed.map((d) => d.building)));
  const found: Shopfronts = { shops: [], boxes: [], tall: new Set(), bare: new Set(), pieces: [] };

  for (const { building, facade } of dressed) {
    if (facade.ground !== 'shops') continue;
    // All windows at the street are of one kind in a building.
    const pane: ShopKind = facade.shutters === 'none' || pick(building.id, 'pane', 0, 1) ? 'barred' : 'shutters';
    const entrances = entrancesOf(building);
    const walls = wallsOf(building, []).map((wall) => {
      const bays = bayCount(wall.length, facade.bay);
      const bay = wall.length / Math.max(1, bays);
      const spot = (s: number, out: number): Pt => [
        wall.a[0] + wall.dir[0] * s + wall.normal[0] * out, wall.a[1] + wall.dir[1] * s + wall.normal[1] * out,
      ];
      const free = Array.from({ length: bays }, (_, i) => !taken(spot((i + 0.5) * bay, 0.6)) && (building.id === STRAND || !columns(spot((i + 0.5) * bay, 0.6)))
        && !entrances.some((e) => distToLine(spot((i + 0.5) * bay, 0), e.line) < e.half + bay / 2));
      const units: Unit[] = [];
      const own = boards.filter((l) => {
        if (REAL_SHOPS.get(l.id)?.painted) return false;
        const [dx, dz] = [l.at[0] - wall.a[0], l.at[2] - wall.a[1]];
        const along = dx * wall.dir[0] + dz * wall.dir[1];
        return Math.abs(dx * wall.normal[0] + dz * wall.normal[1]) < 0.3 && along > 0 && along < wall.length && Math.abs(l.turn - wall.turn) < 0.01;
      });
      for (const sign of own) {
        const along = (sign.at[0] - wall.a[0]) * wall.dir[0] + (sign.at[2] - wall.a[1]) * wall.dir[1];
        const count = Math.max(1, Math.round((sign.maxWidth + 0.41) / bay));
        const first = Math.round(along / bay - count / 2);
        const place = byId.get(sign.id);
        units.push({ first, count, kind: place ? shopKind(place) : 'office', key: sign.id, sign });
      }
      return { wall, bays, bay, spot, free, units };
    });

    // One opening is the way up to the flats, on the wall with the most open bays.
    const main = walls.toSorted((a, b) => b.free.filter(Boolean).length - a.free.filter(Boolean).length)[0];
    if (main && building.id !== STRAND) {
      const spare = main.free.flatMap((ok, i) => (ok && !main.units.some((u) => i >= u.first && i < u.first + u.count) ? [i] : []));
      const first = spare[Math.floor(spare.length / 2)];
      if (first !== undefined) main.units.push({ first, count: 1, kind: 'entry', key: `${building.id}/entry` });
    }

    for (const { wall, bays, bay, spot, free, units } of walls) {
      // Bays that keep their wall down to the street get a stone base.
      const walled = new Set<number>();
      const used = new Set(units.flatMap((u) => Array.from({ length: u.count }, (_, i) => u.first + i)));
      for (let i = 0; i < bays; i++) {
        if (!free[i] || used.has(i)) continue;
        const key = `${building.id}/${wall.seed}/${i}`;
        const [x, z] = spot((i + 0.5) * bay, 0);
        const busy = crowd.filter((p) => Math.hypot(p[0] - x, p[1] - z) < NEAR_SHOPS).length >= 2;
        const seen = photographed(building, wall, i);
        if (seen === 'wall') {
          used.add(i);
          if (!isCorner(wall) && building.id !== STRAND) walled.add(i);
          continue;
        }
        if (seen) {
          units.push({ first: i, count: 1, kind: seen, key });
          used.add(i);
          continue;
        }
        const quiet: (typeof QUIET)[number] = QUIET[hash(`quiet/${key}`) % QUIET.length]!;
        // Never two plain bays side by side.
        const plain: boolean = bays >= PLAIN_FROM && !(i > 0 && free[i - 1] && !used.has(i - 1));
        const calm: ShopKind | null = quiet === 'window' || (!quiet && !plain) ? pane : quiet;
        const kind: ShopKind | null = busy ? UNNAMED[hash(`shop/${key}`) % UNNAMED.length]! : calm;
        if (!kind || kind === pane) walled.add(i);
        if (!kind) continue;
        const joins = isRoom(kind) && pick(key, 'joins', 0, 2) === 0 && i + 1 < bays && free[i + 1] && !used.has(i + 1);
        units.push({ first: i, count: joins ? 2 : 1, kind, key });
        used.add(i).add(joins ? i + 1 : i);
      }
      if (walled.has(0)) found.bare.add(tallKey(building.id, wall.seed, 0));
      for (let i = 0; i < bays; i++) {
        if (!walled.has(i) || walled.has(i - 1)) continue;
        let end = i;
        while (walled.has(end + 1)) end++;
        // On to the frame of a door beside it.
        const beside = (n: number) => {
          const door = units.find((u) => n >= u.first && n < u.first + u.count)?.kind;
          return door === 'entry' ? Math.max(0, bay / 2 - DOOR_HALF) : door === 'garage' || door === 'closed' ? bay * (0.5 - SHOP.half) - 0.02 : 0;
        };
        const [from, to] = [i * bay - beside(i - 1), (end + 1) * bay + beside(end + 1)];
        const [x, z] = spot((from + to) / 2, BASE.deep / 2 - 0.02);
        found.boxes.push({ at: [x, BASE.high / 2, z], size: [to - from, BASE.high, BASE.deep], turn: wall.turn, color: shade(toNumber(facade.trim), 0.72) });
      }
      for (const unit of units) build(found, building, facade, wall, bay, unit);
    }
  }
  dressWindows(found.shops);
  return { ...found, boxes: found.boxes.map((box) => ({ ...box, worn: 'paint' })) };
}

function build({ shops, boxes, tall, pieces }: Shopfronts, building: Dressed['building'], facade: Facade, wall: Wall, bay: number, unit: Unit) {
  const { first, count, kind, key, sign } = unit;
  const { floors, each } = floorsOf(building, facade);
  const middle = (first + count / 2) * bay;
  const place = (along: number, up: number, out: number): Box['at'] => [
    wall.a[0] + wall.dir[0] * along + wall.normal[0] * out, up, wall.a[1] + wall.dir[1] * along + wall.normal[1] * out,
  ];
  const real = REAL_SHOPS.get(key);
  const seed = (hash(`seed/${real?.lights ?? key}`) % 997) / 997;
  const base = { turn: wall.turn, seed, look: 0, wall: 0, upper: false } as const;
  const high = each * SHOP.high;

  // A closed shop with a name keeps its own front.
  if (!isRoom(kind) && !(real && kind === 'closed')) {
    if (kind === 'barred' || kind === 'shutters') {
      const size: Shop['size'] = [Math.min(PANE.wide, bay * 0.6), Math.min(PANE.high, each * 0.94 - PANE.up - 0.3)];
      // A stone frame around it, and a sill.
      const trim = toNumber(facade.trim);
      boxes.push({ at: place(middle, PANE.up + size[1] / 2, 0), size: [size[0] + 0.28, size[1] + 0.28, 0.08], turn: wall.turn, color: trim });
      boxes.push({ at: place(middle, PANE.up - 0.1, 0.06), size: [size[0] + 0.46, 0.12, 0.24], turn: wall.turn, color: shade(trim, 0.92) });
      shops.push({ ...base, kind, at: place(middle, PANE.up, 0.03), size, color: facade.shutter, shutter: 'none' });
      return;
    }
    const size: Shop['size'] = [bay * SHOP.half * 2, high];
    const street = streetFront(building.id, facade, wall);
    if ((kind === 'closed' || kind === 'entry') && street) {
      pieces.push(streetOpening(kind, street, middle, size[0], wall.turn, place));
      if (kind === 'closed') return;
      // Stone around the door.
      const stone = DOOR.stone - DOOR.half;
      const trim = toNumber(facade.trim);
      for (const s of [-1, 1]) boxes.push({ at: place(middle + s * (DOOR.half + stone / 2), DOOR.high / 2, 0.07), size: [stone, DOOR.high, 0.18], turn: wall.turn, color: trim });
      boxes.push({ at: place(middle, DOOR.high + 0.13, 0.08), size: [DOOR.stone * 2 + 0.1, 0.26, 0.24], turn: wall.turn, color: trim });
      return;
    }
    const color = kind === 'closed' ? DOORS[pick(key, 'door', 0, DOORS.length - 1)]! : facade.trim;
    shops.push({ ...base, kind, at: place(middle, 0, 0), size, color, shutter: 'none' });
    if (kind === 'closed') lintel(boxes, place, wall.turn, middle, size[0], high, toNumber(facade.trim));
    return;
  }

  const board = sign ? signColors(sign.id)[0] : null;
  const color = real?.clad ?? board ?? CLAD[pick(key, 'clad', 0, CLAD.length - 1)]!;
  const paint = toNumber(color);
  const wide = count * bay - 0.12;
  const inner = wide - PILLAR * 2;
  const two = real ? Boolean(real.tall) && floors > 2 : Boolean(sign) && count > 1 && floors > 2 && ['clothes', 'gowns', 'shoes', 'food', 'bank'].includes(kind) && pick(key, 'tall', 0, 9) < 4;
  const top = two ? each * 1.93 : each * 0.985;
  // Pillars on both sides, a band behind the sign, and a step. The band ends a little beside the pillars' sides, because two
  // surfaces in the same place would show as a comb of stripes. The step meets the one of the next shop, up to a thin joint.
  for (const s of [-1, 1]) boxes.push({ at: place(middle + s * (wide - PILLAR) / 2, top / 2, 0.08), size: [PILLAR, top, 0.2], turn: wall.turn, color: paint });
  boxes.push({ at: place(middle, (high + each * 0.985) / 2, 0.06), size: [wide - 0.03, each * 0.985 - high, 0.14], turn: wall.turn, color: shade(paint, 0.94) });
  boxes.push({ at: place(middle, 0.12, 0.14), size: [count * bay - 0.012, 0.24, 0.32], turn: wall.turn, color: 0x9a948a });
  if (real?.panes) {
    // Its parts go from left to right as you look at it, and the wall runs the other way.
    const front = panedFront(real, inner, high, wall.turn, (along, up, out) => place(middle - along, up, out));
    boxes.push(...front.boxes);
    shops.push(...front.openings.map(({ along, up, size, door }): Shop => ({ ...base, kind, at: place(middle - along, up, 0), size, color, shutter: 'none', upper: !door, ...(door ? {} : { part: true }) })));
    // A thin roof over the sign.
    boxes.push({ at: place(middle, each * 0.985 + 0.05, 0.11), size: [wide + 0.1, 0.06, 0.26], turn: wall.turn, color: 0x55585a });
    return;
  }
  if (real?.cloth) {
    const front = slattedFront(real, inner, high, each * 0.985, wall.turn, (along, up, out) => place(middle - along, up, out));
    boxes.push(...front.boxes);
    // Without a door, the first window stands for the shop.
    shops.push(...front.openings.map(({ along, up, size }, i): Shop => ({ ...base, kind, at: place(middle - along, up, 0), size, color: front.frame, shutter: 'none', upper: i > 0, ...(i ? { part: true } : {}) })));
    return;
  }
  const shutter: Shutter = real ? (real.shutter ?? 'none') : count > 1 && ['shoes', 'clothes', 'bags', 'gowns', 'books', 'cases'].includes(kind) && pick(key, 'shutter', 0, 9) < 5 ? 'middle' : 'none';
  shops.push({ ...base, kind, at: place(middle, 0.24, 0), size: [inner, high - 0.24], color, shutter });
  if (!two) return;
  shops.push({ ...base, kind, at: place(middle, each * 1.06, 0.02), size: [inner, each * 0.78], color, shutter: 'none', upper: true });
  boxes.push({ at: place(middle, each * 1.02, 0.1), size: [wide + 0.03, each * 0.09, 0.22], turn: wall.turn, color: paint });
  boxes.push({ at: place(middle, each * 1.885, 0.12), size: [wide + 0.1, each * 0.1, 0.3], turn: wall.turn, color: paint });
  for (let i = 0; i < count; i++) tall.add(tallKey(building.id, wall.seed, first + i));
}

/** A plain stone frame around a metal door. */
function lintel(boxes: Box[], place: (a: number, u: number, o: number) => Box['at'], turn: number, middle: number, wide: number, high: number, color: number) {
  boxes.push({ at: place(middle, high + 0.1, 0.05), size: [wide + 0.3, 0.2, 0.12], turn, color });
  // The box the metal door rolls into.
  boxes.push({ at: place(middle, high - 0.14, 0.1), size: [wide, 0.3, 0.2], turn, color: 0x7b7f80 });
}
