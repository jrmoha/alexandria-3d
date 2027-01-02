import { inRing, type Pt } from '../../shared/geometry.ts';
import { pick } from '../../shared/hash.ts';
import type { Area } from '../../shared/schema.ts';
import { type Facade, shade, toNumber } from '../../shared/facades.ts';
import { storeys } from '../../shared/storeys.ts';
import type { Box } from '../details.ts';
import { type Wall, wallsOf, windowState } from '../walls.ts';
import { hasOwnShape } from '../worshipPlace.ts';
import { balconySpans, bayCount, shutterAt, windowOf } from './layout.ts';
import type { PartKind } from './parts.ts';
import { doctorSigns } from './plates.ts';
import { type Balcony, dressStreet, type Piece, streetFront } from './street.ts';
import { placeOn, SAAD } from './streets.ts';
import { type Cable, type Mark, weather } from './wear.ts';

export type Part = {
  kind: PartKind;
  at: [x: number, y: number, z: number];
  scale: [across: number, up: number, out: number];
  turn: number;
  color: number;
};
/** A patch of soft shade on a wall: dark along its top edge, clear at the bottom. */
export type Shade = { from: Box['at']; to: Box['at']; drop: number; dark: number };
export type Front = { boxes: Box[]; parts: Part[]; shades: Shade[] };
/** What only the fronts with the building kit have. */
export type StreetExtras = { pieces: Piece[]; marks: Mark[]; cables: Cable[]; plates: Box[] };
type Building = Area['buildings'][number];

const IRON = 0x2b2f2e;
const AC = 0xd5d6d0;
const GLASS = 0x3f4d54;
const WINDOW_FRAMES = [0xe4e2da, 0x8d8a80, 0x5a4636, 0xcfd3d3];
const PIPES = [0x4a4d4e, 0x9a9486, 0x6d6a62];
/** The steps of the kit's cornice, from `cornice` in scripts/kit/parts.py: how far each stands out, and from what height to what height. */
const CORNICE = [[0.1, 0, 0.15], [0.17, 0.15, 0.27], [0.38, 0.27, 0.4], [0.5, 0.4, 0.5]] as const;
const BIG_OUT = 0.95;
const SMALL_OUT = 0.5;
const WRAP_OUT = 1.4;

/** Floors as numbers above the ground, and the height of each one. */
export function floorsOf(building: Building, facade: Facade) {
  if (facade.floors) return { floors: facade.floors, each: building.height / facade.floors };
  return storeys(building.height);
}

const NOTHING: ReadonlySet<string> = new Set();
/** Names one bay of one wall, for shops that are two floors tall. */
export const tallKey = (id: string, seed: number, bay: number) => `${id}/${seed}/${bay}`;

/** Everything that stands out from a building's walls, in big boxes (always drawn) and small parts (drawn nearby). */
export function buildFront(building: Building, facade: Facade, others: readonly Building[], covered: ReadonlySet<string> = NOTHING, bare: ReadonlySet<string> = NOTHING): Front & StreetExtras {
  const front: Front & StreetExtras = { boxes: [], parts: [], shades: [], pieces: [], marks: [], cables: [], plates: [] };
  const near = neighbors(building, others);
  const walls = wallsOf(building, near);
  const house: House = { id: building.id, facade, walls, others: near, known: new Map() };
  for (const wall of walls) dressWall(front, building, facade, wall, house, covered, bare);
  // Some real outlines overlap a little, and small parts would then stick into the neighbor.
  return { ...front, boxes: inSight(front.boxes, building), parts: front.parts.filter(({ at: [x, , z] }) => !near.some((o) => inRing([x, z], o.outer))) };
}

/** The four corners of a box, seen from above. */
function cornersOf({ at: [x, , z], size, turn }: Box): Pt[] {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => {
    const [across, out] = [(i! * size[0]) / 2, (j! * size[2]) / 2];
    return [x + across * c + out * s, z - across * s + out * c];
  });
}

const endOf = ({ a, dir, length }: Wall): Pt => [a[0] + dir[0] * length, a[1] + dir[1] * length];

/** The floor of a balcony, seen from above. It starts a little in front of the wall, so that two in line don't meet. */
function standing({ a, dir, normal }: Wall, middle: number, wide: number, deep: number): Pt[] {
  return [[-wide / 2, 0.02], [wide / 2, 0.02], [wide / 2, deep], [-wide / 2, deep]].map(([s, o]) => [a[0] + dir[0] * (middle + s!) + normal[0] * o!, a[1] + dir[1] * (middle + s!) + normal[1] * o!]);
}
const meet = (p: readonly Pt[], q: readonly Pt[]) => touched(p, q) || touched(q, p);
type Span = { middle: number; width: number; first: number; count: number };
/** One house while its front is made. Walls ask each other about balconies, so each answer is kept. */
type House = { id: string; facade: Facade; walls: readonly Wall[]; others: readonly Building[]; known: Map<Wall, { stay: Span[]; gone: Span[] }> };

/** The balconies of a wall without the kit: their middle, width and bays. */
function spansOn({ balcony: { where }, bay: own, windows }: Facade, length: number, bays: number): Span[] {
  const bay = length / Math.max(1, bays);
  return balconySpans(where, bays, length).map(([first, count]) => ({
    middle: (first + count / 2) * bay,
    width: where === 'ends' ? length + 0.1 : where === 'every' ? windowOf({ windows, bay: own }).half * 2 * bay + (own ? 1.2 : 0.5) : count * bay - 0.6,
    first, count,
  })).filter((s) => s.width > 0.8);
}
const depthOf = ({ balcony: { where } }: Facade) => (where === 'every' ? SMALL_OUT : where === 'ends' ? WRAP_OUT : BIG_OUT);
/** Whether nothing of another house stands where something on this wall would reach. */
const clearOf = ({ a, dir, normal }: Wall, others: readonly Building[]) => (from: number, to: number, out: number) =>
  [0, 0.5, 1].every((t) => [0.3, out + 0.1].every((d) => {
    const along = from + (to - from) * t;
    return !others.some((o) => inRing([a[0] + dir[0] * along + normal[0] * d, a[1] + dir[1] * along + normal[1] * d], o.outer));
  }));

/**
 * The balconies of a wall without the kit. At an inner corner two walls can want one in the same place. Then the made-up one on the shorter wall
 * is `gone`, or the one beside a front whose kit is set by hand from photos. Ones from photos stay, and ones around a whole house meet at its corners on purpose.
 */
function oldBalconies(house: House, wall: Wall): { stay: Span[]; gone: Span[] } {
  const known = house.known.get(wall);
  if (known) return known;
  const { id, facade, walls, others } = house;
  const deep = depthOf(facade);
  const clear = clearOf(wall, others);
  const spans = spansOn(facade, wall.length, bayCount(wall.length, facade.bay)).filter((s) => clear(s.middle - s.width / 2, s.middle + s.width / 2, deep));
  let taken: Pt[][] = [];
  if (spans.length && facade.source !== 'photo' && facade.balcony.where !== 'ends') {
    const first = walls.filter((w) => {
      if (w === wall || !w.open) return false;
      const kit = streetFront(id, facade, w);
      return kit ? !kit.fromWall : w.length > wall.length || (w.length === wall.length && walls.indexOf(w) < walls.indexOf(wall));
    });
    taken = first.flatMap((w) => balconiesOn(house, w));
  }
  const gone = spans.filter((s) => taken.some((other) => meet(standing(wall, s.middle, s.width, deep), other)));
  const found = { stay: spans.filter((s) => !gone.includes(s)), gone };
  house.known.set(wall, found);
  return found;
}

/** Where the balconies of a wall are, seen from above. Ones around a whole house meet at its corners on purpose. */
function balconiesOn(house: House, wall: Wall): Pt[][] {
  const { id, facade } = house;
  const { where } = facade.balcony;
  const bays = bayCount(wall.length, facade.bay);
  if (!bays || where === 'ends') return [];
  const bay = wall.length / bays;
  const kit = streetFront(id, facade, wall);
  if (kit) return kit.balconies.map((b) => standing(wall, (b.first + b.count / 2) * bay, b.width, b.kind === 'own' && where !== 'every' ? BIG_OUT : 1));
  return oldBalconies(house, wall).stay.map((s) => standing(wall, s.middle, s.width, depthOf(facade)));
}

/** Whether a side of the ring passes through the area between these corners. A ledge across a recess has its ends in the house, and the rest of it is in the open. */
function touched(corners: readonly Pt[], ring: readonly Pt[]) {
  const turn = (p: Pt, q: Pt, r: Pt) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return ring.some((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    return inRing(a, corners) || corners.some((c, k) => {
      const d = corners[(k + 1) % corners.length]!;
      return turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0;
    });
  });
}

/** The boxes without those that are completely inside another one or inside their own house, where nobody can see them. Other houses may have a low part or a passage. */
export function inSight(boxes: readonly Box[], house: Building): Box[] {
  const solid = !house.holes.length && !hasOwnShape(house.id);
  const around = boxes.map((box) => ({ box, low: box.at[1] - box.size[1] / 2, high: box.at[1] + box.size[1] / 2, corners: cornersOf(box), cos: Math.cos(box.turn), sin: Math.sin(box.turn) }));
  type Around = (typeof around)[number];
  const within = (a: Around, b: Around) => {
    // Most boxes differ in height, so this comes first.
    if (a.low < b.low - 1e-6 || a.high > b.high + 1e-6 || b.box.tilt) return false;
    const { at, size } = b.box;
    return a.corners.every(([x, z]) => {
      const [dx, dz] = [x - at[0], z - at[2]];
      return Math.abs(dx * b.cos - dz * b.sin) <= size[0] / 2 + 1e-6 && Math.abs(dx * b.sin + dz * b.cos) <= size[2] / 2 + 1e-6;
    });
  };
  const hidden = (a: Around, i: number) => !a.box.tilt && (
    (solid && a.high < house.height && a.corners.every((corner) => inRing(corner, house.outer)) && !touched(a.corners, house.outer))
    // Of two equal boxes the last one stays.
    || around.some((b, k) => k !== i && within(a, b) && (k > i || !within(b, a))));
  return boxes.filter((_, i) => !hidden(around[i]!, i));
}

const REACH = 4;
/** Buildings close enough for a front to touch. */
function neighbors(building: Building, others: readonly Building[]): Building[] {
  const [x0, x1, z0, z1] = extent(building.outer);
  return others.filter((o) => {
    const [a0, a1, c0, c1] = extent(o.outer);
    return a0 < x1 + REACH && a1 > x0 - REACH && c0 < z1 + REACH && c1 > z0 - REACH;
  });
}
const extents = new WeakMap<readonly Pt[], [number, number, number, number]>();
function extent(ring: readonly Pt[]) {
  const known = extents.get(ring);
  if (known) return known;
  const [xs, zs] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
  const found: [number, number, number, number] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  extents.set(ring, found);
  return found;
}

function dressWall({ boxes, parts, shades, pieces, marks, cables, plates }: Front & StreetExtras, building: Building, facade: Facade, wall: Wall, house: House, covered: ReadonlySet<string>, bare: ReadonlySet<string>) {
  const { walls, others } = house;
  const { a, dir, normal, length, turn, open, seed } = wall;
  const { height } = building;
  const { floors, each } = floorsOf(building, facade);
  const paint = toNumber(facade.wall);
  const trim = toNumber(facade.trim);
  const wood = toNumber(facade.shutter);
  const place = (along: number, up: number, out: number): Box['at'] => [
    a[0] + dir[0] * along + normal[0] * out, up, a[1] + dir[1] * along + normal[1] * out,
  ];
  const add = (kind: PartKind, along: number, up: number, out: number, scale: Part['scale'], color: number, spin = 0) =>
    parts.push({ kind, at: place(along, up, out), scale, turn: turn + spin, color });
  const slab = (along: number, up: number, out: number, size: Box['size'], color: number) =>
    boxes.push({ at: place(along, up, out), size, turn, color, ...(color === GLASS && { glass: true, worn: 'curtains' }) });
  const shadow = (start: number, end: number, y: number, drop: number, dark: number) =>
    shades.push({ from: place(start, y, 0.02), to: place(end, y, 0.02), drop, dark });
  const clear = clearOf(wall, others);

  const kit = streetFront(building.id, facade, wall);
  const taken = kit?.fromWall ? walls.filter((w) => w !== wall && w.open && (w.length > length || !streetFront(building.id, facade, w))).flatMap((w) => balconiesOn(house, w)) : [];
  roofEdge();
  if (!open) return;
  const bays = bayCount(length, facade.bay);
  const bay = length / Math.max(1, bays);
  const plain = facade.windows === 'wide';
  const typical = facade.source === 'typical';

  // Ledges: one over the ground floor, and thin lines between the others.
  if (facade.ground !== 'columns') {
    slab(length / 2, each + 0.02, 0.09, [length + 0.1, 0.16, 0.2], trim);
    for (let floor = 2; floor < floors; floor++) {
      if (plain || kit || floor % 2 === 0) slab(length / 2, floor * each, 0.03, [length, 0.1, 0.1], shade(trim, 0.97));
    }
  }
  if (facade.ground === 'columns' && length > 8 && length < 24) {
    // The columns themselves are in chamber.ts.
    slab(length / 2, height * 0.32, 0.02, [length * 0.2, height * 0.64, 0.1], 0x2b241c);
    slab(length / 2, height * 0.67, 0.12, [length * 0.26, height * 0.06, 0.3], trim);
  }

  if (facade.ribs) {
    for (let i = 0; i <= bays; i++) {
      const along = Math.min(length - 0.4, Math.max(0.4, i * bay));
      const wide = i % 2 ? 0.8 : 1.15;
      // On a narrow wall it would reach over the window.
      const opening = windowOf(facade).half * bay + 0.02;
      const over = [i > 0 ? (i - 0.5) * bay + opening - (along - wide / 2) : 0, i < bays ? along + wide / 2 - ((i + 0.5) * bay - opening) : 0].map((d) => Math.max(0, d)) as [number, number];
      slab(along + (over[0] - over[1]) / 2, (each + height) / 2, 0.06, [wide - over[0] - over[1], height - each, 0.14], trim);
    }
  }

  // A rain pipe near one end of the wall. It ends above a shop or a door, so it doesn't cross a sign.
  const corner = tallKey(building.id, seed, 0);
  const byRule = !kit || kit.fromWall;
  const toGround = byRule && (bare.has(corner) || (!kit && facade.ground !== 'shops'));
  const foot = toGround ? 0 : byRule && covered.has(corner) ? 2 * each + 0.1 : each + 0.1;
  if (typical && length > 6) slab(0.3, (foot + height) / 2, 0.08, [0.11, height - foot, 0.11], PIPES[pick(building.id, 'pipe', 0, PIPES.length - 1)]!);
  // There it bends into the wall.
  if (foot && typical && length > 6) slab(0.3, foot + 0.05, 0.07, [0.17, 0.2, 0.17], PIPES[pick(building.id, 'pipe', 0, PIPES.length - 1)]!);

  // Shops two floors tall cover the first floor.
  const hidden = (floor: number, first: number, count: number) =>
    floor === 1 && Array.from({ length: count }, (_, i) => covered.has(tallKey(building.id, seed, first + i))).includes(true);

  const { rail, where, from } = facade.balcony;
  const small = where === 'every';
  const out = depthOf(facade);

  if (kit && bays) {
    const front = { ...kit, balconies: kit.balconies.filter((b) => {
      if (!kit.fromWall) return true;
      const middle = (b.first + b.count / 2) * bay;
      // The kit's balconies are 1 m deep. The others are as deep as on the map's other streets.
      const deep = b.kind === 'own' ? out : Math.max(1, out);
      return clear(middle - b.width / 2, middle + b.width / 2, deep) && !taken.some((other) => meet(standing(wall, middle, b.width, deep), other));
    }) };
    const work = dressStreet({
      id: building.id, wall, facade, front, drawn: (...b) => (kit.fromWall ? drawn(...b) : null), bays, floors, each, place, tint: shade, colors: { trim, wood }, hidden: (floor, i) => hidden(floor, i, 1),
    });
    pieces.push(...work.pieces);
    for (const { along, up, wide, tall, round } of work.frames) add(round ? 'roundFrame' : 'frame', along, up, 0, [wide, tall, 1], trim);
    for (const b of work.blocks) slab(b.along, b.up, b.out, b.size, b.color ?? trim);
    for (const s of work.shades) shadow(s.from, s.to, s.up, 1.5, 1);
    const { half, low, high } = windowOf(facade);
    const worn = weather({ id: building.id, wall, wear: Math.min(1, facade.wear * kit.wet), bays, floors, each, work, place, window: [half, low, high], proud: kit.proud, eaves: kit.fromWall === true && !kit.cornice && facade.roof !== 'plain', endsHang: !kit.fromWall, inner: innerCorner(), pipe: typical && length > 6 });
    marks.push(...worn.marks);
    cables.push(...worn.cables);
    boxes.push(...worn.boxes.map((b) => ({ ...b, turn })));
    if (placeOn(SAAD, wall)) {
      plates.push(...doctorSigns({ id: building.id, wall, bays, floors, each, work, worn, place, proud: kit.proud, window: { wide: half * 2 * bay, tall: (high - low) * each }, clear }));
    }
    return;
  }

  const { stay: spans, gone } = oldBalconies(house, wall);
  for (let floor = from; floor < floors; floor++) for (const s of spans) if (!hidden(floor, s.first, s.count)) balcony(s.middle, s.width, floor * each, facade.balcony.lattice?.includes(floor));

  const { half, low, high } = windowOf(facade);
  if (!half) return;
  const width = half * 2 * bay;
  // At an inner corner a balcony of the next wall can reach in front of this one.
  const nextTo = (middle: number) => walls.some((w) => w !== wall && w.open && balconiesOn(house, w).some((other) => meet(standing(wall, middle, 0.9, 0.45), other)));
  for (let floor = facade.ground === 'windows' ? 0 : 1; floor < floors; floor++) {
    const bottom = (floor + low) * each;
    const tall = (high - low) * each;
    const round = facade.round.includes(floor);
    const head = facade.heads[Math.min(Math.max(0, floor - 1), facade.heads.length - 1)]!;
    for (let i = 0; i < bays; i++) {
      if (hidden(floor, i, 1)) continue;
      const middle = (i + 0.5) * bay;
      const state = windowState(i, floor, seed);
      if (!plain) {
        const kind = round ? 'roundFrame' : head === 'none' ? 'frame' : `${head}Head` as const;
        add(kind, middle, bottom, 0, [width, tall, 1], trim);
      }
      const shutter = shutterAt(facade, state);
      if (shutter !== 'bare' && !round && !plain) {
        const color = shade(wood, 0.88 + (state % 4) * 0.07);
        // Open leaves stand a little away from the wall. Closed ones cover the glass.
        const ajar = 0.12 + (state % 3) * 0.16;
        const closed = shutter === 'closed';
        add('leaf', middle + width / 2, bottom, 0.05, [width / 2, tall, 1], color, closed ? 0 : ajar - Math.PI);
        add('leaf', middle - width / 2, bottom, 0.05, [width / 2, tall, 1], color, closed ? Math.PI : -ajar);
      }
      // Where one is gone, the balcony of the other wall is too close for an air conditioner.
      const onBalcony = floor >= from && [...spans, ...gone].some((s) => i >= s.first && i < s.first + s.count);
      const cooled = typical && pick(`${building.id}/${seed}/${floor}/${i}`, 'cooler', 0, 99) < 14;
      if ((state === 10 || cooled) && !onBalcony && floor > 0 && !(floor >= from && nextTo(middle))) add('cooler', middle, bottom - 0.45, 0.06, [1, 1, 1], AC);
    }
  }

  /** What the kit can't do on the fronts it dresses: balconies with a solid rail, and ones that became a room. */
  function drawn(kind: Balcony['kind'], middle: number, wide: number, y: number, floor: number) {
    const ledge = floor * each;
    if (kind === 'own') {
      // Only the ones on brackets hang higher. The others start at the ledge, as on the map's other streets.
      const room = isRoom(middle, ledge);
      // One around the whole house hangs low enough to cover the window sills, which would stick out under it.
      const opening = windowOf(facade);
      const sill = ledge + (opening.low - (opening.high - opening.low) * 0.11) * each + 0.01;
      const up = rail === 'solid' || room ? ledge : where === 'ends' ? Math.min(y, sill) : y;
      balcony(middle, wide, up, false, ledge);
      return { up, room };
    }
    if (!isRoom(middle, ledge)) return null;
    const key = keyOf(middle, ledge);
    slab(middle, ledge + 0.06, out / 2, [wide, 0.14, out], trim);
    closedIn(middle, wide, ledge, WINDOW_FRAMES[pick(key, 'frames', 0, WINDOW_FRAMES.length - 1)]!);
    return { up: ledge, room: true };
  }

  function keyOf(middle: number, ledge: number) {
    return `${building.id}/${seed}/${ledge.toFixed(1)}/${middle.toFixed(1)}`;
  }
  /** Whether someone made a room of a balcony. By the height of its floor, so that a raised one gives the same answer. */
  function isRoom(middle: number, ledge: number) {
    return typical && !small && pick(keyOf(middle, ledge), 'closed-in', 0, 99) < 24;
  }

  function balcony(middle: number, wide: number, y: number, lattice = false, raisedFrom?: number) {
    slab(middle, y + 0.06, out / 2, [wide, 0.14, out], trim);
    if (raisedFrom === undefined) shadow(middle - wide / 2, middle + wide / 2, y, small ? 0.7 : 1.5, 1);
    const sides = [-1, 1] as const;
    const key = keyOf(middle, raisedFrom ?? y);
    if (isRoom(middle, raisedFrom ?? y)) {
      closedIn(middle, wide, y, WINDOW_FRAMES[pick(key, 'frames', 0, WINDOW_FRAMES.length - 1)]!);
      return;
    }
    if (typical && !small && wide > 1.6 && pick(key, 'washing', 0, 99) < 22) {
      const lines = Math.max(1, Math.floor(wide / 1.3));
      for (let k = 0; k < lines; k++) add('laundry', middle + (k - (lines - 1) / 2) * 1.1, y + 0.98, out + 0.16, [1.05, 1.25, 1], 0xffffff);
    }
    if (rail === 'solid') {
      slab(middle, y + 0.55, out - 0.05, [wide, 0.85, 0.1], shade(paint, 1.03));
      for (const s of sides) slab(middle + s * (wide / 2 - 0.05), y + 0.55, out / 2, [0.1, 0.85, out], shade(paint, 0.98));
      return;
    }
    const kind = lattice ? 'lattice' : rail === 'iron' ? 'iron' : 'balusters';
    const color = rail === 'iron' ? IRON : trim;
    const panels = Math.max(1, Math.round(wide));
    for (let k = 0; k < panels; k++) {
      add(kind, middle - wide / 2 + ((k + 0.5) * wide) / panels, y + 0.13, out - 0.06, [wide / panels, 1, 1], color);
    }
    for (const s of sides) add(kind, middle + s * (wide / 2 - 0.05), y + 0.13, out / 2, [out - 0.1, 1, 1], color, Math.PI / 2);
    const supports = Math.max(2, Math.round(wide / 1.7) + 1);
    for (let k = 0; k < supports; k++) {
      add('bracket', middle - wide / 2 + 0.15 + (k * (wide - 0.3)) / (supports - 1), y, 0, [1, small ? 0.4 : 0.62, out * 0.82], trim);
    }
  }

  /** A balcony that became a room: a low panel, glass all around, and a flat top. */
  function closedIn(middle: number, wide: number, y: number, frame: number) {
    const tall = Math.min(2.75, each - 0.75);
    slab(middle, y + 0.13 + tall / 2, out / 2 - 0.05, [wide - 0.12, tall, out - 0.12], GLASS);
    slab(middle, y + 0.55, out / 2 - 0.02, [wide - 0.04, 0.85, out - 0.04], shade(paint, 1.04));
    slab(middle, y + 0.13 + tall, out / 2, [wide + 0.06, 0.12, out + 0.08], frame);
    const posts = Math.max(2, Math.round(wide / 0.95) + 1);
    for (let k = 0; k < posts; k++) {
      const along = middle - wide / 2 + 0.06 + (k * (wide - 0.12)) / (posts - 1);
      slab(along, y + 0.13 + tall / 2, out - 0.08, [0.07, tall, 0.08], frame);
    }
    slab(middle, y + 0.13 + tall * 0.76, out - 0.09, [wide - 0.08, 0.06, 0.08], frame);
  }

  /** Whether another wall with the kit comes out toward the street where this one starts. */
  function innerCorner() {
    return walls.some((w) => w !== wall && w.open && streetFront(building.id, facade, w) && [[w.a, endOf(w)], [endOf(w), w.a]].some(([p, q]) =>
      Math.hypot(p![0] - a[0], p![1] - a[1]) < 0.05 && (q![0] - a[0]) * normal[0] + (q![1] - a[1]) * normal[1] > 0.3));
  }

  /** The kit's cornice stops where its wall does. At an outside corner this fills the notch between two of them. */
  function corniceEnds() {
    const near = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.05;
    for (const [end, next] of [[0, walls.find((w) => near(endOf(w), a))], [1, walls.find((w) => near(w.a, endOf(wall)))]] as const) {
      if (!next?.open || !streetFront(building.id, facade, next)?.cornice) continue;
      const turned = (dir[0] * next.dir[1] - dir[1] * next.dir[0]) * (end ? 1 : -1);
      if (turned < 0.05) continue;
      const angle = Math.acos(dir[0] * next.dir[0] + dir[1] * next.dir[1]);
      // At a sharp corner the full length would stick out of the other wall's cornice, so there the tip stays blunt.
      const reach = Math.min(Math.tan(angle / 2), 1 / Math.sin(angle));
      for (const [deep, bottom, top] of CORNICE) {
        const wide = deep * reach;
        slab(end ? length + wide / 2 : -wide / 2, height - 0.46 + (bottom + top) / 2, deep / 2, [wide, top - bottom, deep], trim);
      }
    }
  }

  function roofEdge() {
    const { roof } = facade;
    const top = shade(paint, 0.97);
    if (!open || roof === 'plain') {
      slab(length / 2, height + 0.4, -0.1, [length, 0.8, 0.2], top);
      return;
    }
    shadow(0, length, height - 0.35, 1.1, 0.9);
    // The cornice: two steps, on a row of small supports.
    if (kit?.cornice) {
      slab(length / 2, height + 0.4, -0.1, [length, 0.8, 0.2], top);
      corniceEnds();
      return;
    }
    slab(length / 2, height - 0.06, 0.24, [length + 0.4, 0.2, 0.52], trim);
    slab(length / 2, height - 0.26, 0.12, [length + 0.2, 0.2, 0.28], trim);
    const supports = Math.floor(length / 0.95);
    for (let k = 0; k < supports; k++) add('bracket', ((k + 0.5) * length) / supports, height - 0.16, 0, [0.9, 0.42, 0.42], trim);
    if (roof === 'balusters') {
      const panels = Math.max(1, Math.round(length));
      for (let k = 0; k < panels; k++) add('balusters', ((k + 0.5) * length) / panels, height, -0.12, [length / panels, 1, 1], trim);
      const posts = Math.max(1, Math.round(length / 4));
      for (let k = 0; k <= posts; k++) slab((k * length) / posts, height + 0.5, -0.12, [0.42, 1, 0.34], trim);
      return;
    }
    if (roof === 'crests') {
      slab(length / 2, height + 0.3, -0.1, [length, 0.6, 0.2], paint);
      const points = Math.max(1, Math.round(length / 0.62));
      for (let k = 0; k < points; k++) add('crest', ((k + 0.5) * length) / points, height + 0.6, 0, [length / points, 0.75, 1], trim);
      return;
    }
    if (roof === 'pediment' && length > 8 && length < 24) {
      add('gable', length / 2, height + 0.04, 0, [length, length * 0.2, 1], trim);
      return;
    }
    slab(length / 2, height + 0.4, -0.1, [length, 0.8, 0.2], top);
    if (roof === 'scrolls' && length > 6) {
      const count = Math.max(1, Math.round(length / 11));
      for (let k = 0; k < count; k++) {
        const middle = ((k + 0.5) * length) / count;
        if (k % 2 === pick(building.id, 'gable', 0, 1)) add('gable', middle, height + 0.7, -0.05, [4, 1.1, 0.4], trim);
        else add('scroll', middle, height + 0.7, -0.02, [1.1, 1, 1], trim);
      }
    }
  }
}
