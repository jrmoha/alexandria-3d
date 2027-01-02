import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { STRAND, strandSpace } from '../strandPlace.ts';
import { isCorner, METROPOLE, metropoleWalls } from '../metropolePlace.ts';
import { facadesSchema } from '../../shared/facades.ts';
import { distToLine, insideAny, nearBox } from '../../shared/geometry.ts';
import { areaSchema } from '../../shared/schema.ts';
import { dress } from '../dress.ts';
import { backWall, onStands, outfits, stock, wears } from './outfits.ts';
import { buildFront } from '../kit/front.ts';
import { estimateWidth, shopSigns } from '../labels.ts';
import { bayCount } from '../kit/layout.ts';
import { wallsOf } from '../walls.ts';
import { FRONT, METRO, metroCorner } from '../cinemaPlace.ts';
import { mayHaveAwning, ROOMS, SHOP_KINDS, shopKind } from './kinds.ts';
import { entrancesOf, type Shop, shopfronts } from './plan.ts';
import { REAL_SHOPS } from './real.ts';
import { WOOD } from './slatted.ts';

const read = (name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, 'utf8')) as unknown;
const area = areaSchema.parse(read('raml'));
const dressed = dress(area.buildings, facadesSchema.parse(read('facades')).facades);
const signs = shopSigns({ places: area.places, buildings: dressed.map((d) => d.building) });
const { shops, boxes, tall, bare, pieces } = shopfronts(dressed, signs, area.places);
const boards = signs.filter((s) => s.kind === 'shop');
const isShop = (s: Shop) => (ROOMS as readonly string[]).includes(s.kind);

test('every opening faces open air', () => {
  expect(shops.length).toBeGreaterThan(500);
  const inBuilding = insideAny(dressed.map((d) => d.building.outer));
  const blocked = shops.filter(({ at, turn }) => inBuilding([at[0] + Math.sin(turn) * 0.5, at[2] + Math.cos(turn) * 0.5]));
  expect(blocked).toEqual([]);
});

test("no front is cut by a landmark's entrance", () => {
  const entrances = dressed.flatMap((d) => entrancesOf(d.building));
  expect(entrances.length).toBeGreaterThanOrEqual(3);
  const cut = shops.filter((s) => entrances.some((e) => distToLine([s.at[0], s.at[2]], e.line) < e.half + s.size[0] / 2 - 0.1));
  expect(cut).toEqual([]);
});

test('Banque Misr is the first front beside Metro Cinema, and closed', () => {
  const { a, dir, normal, length } = metroCorner(area.buildings.find((b) => b.id === METRO)!).front;
  const board = boards.find((b) => b.id === 'node/3053266391')!;
  const [dx, dz] = [board.at[0] - a[0], board.at[2] - a[1]];
  expect(Math.abs(dx * normal[0] + dz * normal[1])).toBeLessThan(0.3);
  const gap = length - FRONT - (dx * dir[0] + dz * dir[1]) - board.maxWidth / 2;
  expect(Math.abs(gap)).toBeLessThan(0.5);
  expect(shops.find((s) => Math.hypot(s.at[0] - board.at[0], s.at[2] - board.at[2]) < 0.3)?.kind).toBe('closed');
});

test('every board has its own front, of the right type', () => {
  let found = 0;
  for (const board of boards) {
    const own = shops.filter((s) => s.turn === board.turn && Math.hypot(s.at[0] - board.at[0], s.at[2] - board.at[2]) < 0.3);
    if (own.length) found++;
    for (const s of own) expect(s.kind).toBe(shopKind(area.places.find((p) => p.id === board.id)!));
  }
  expect(found / boards.length).toBeGreaterThan(0.93);
});

test('windows at the street are of one kind in a building, and the stone base leaves doors open', () => {
  const panes = shops.filter((s) => s.kind === 'barred' || s.kind === 'shutters');
  expect(panes.length).toBeGreaterThan(3000);
  for (const { building } of dressed.slice(0, 300)) {
    const border = [...building.outer, building.outer[0]!];
    const box = nearBox(building.outer, 0.2);
    const own = panes.filter((s) => box([s.at[0], s.at[2]]) && distToLine([s.at[0], s.at[2]], border) < 0.05);
    const shared = own.filter((s) => dressed.every((d) => d.building === building || distToLine([s.at[0], s.at[2]], [...d.building.outer, d.building.outer[0]!]) > 0.3));
    expect(new Set(shared.map((s) => s.kind)).size).toBeLessThan(2);
  }
  const bases = boxes.filter((b) => b.size[1] === 0.6);
  expect(bases.length).toBeGreaterThan(500);
  const doors = shops.filter((s) => s.kind === 'entry' || s.kind === 'garage');
  const inTheWay = doors.filter((s) => bases.some((b) => {
    const [dx, dz] = [s.at[0] - b.at[0], s.at[2] - b.at[2]];
    const along = Math.abs(dx * Math.cos(b.turn) - dz * Math.sin(b.turn));
    return Math.abs(dx * Math.sin(b.turn) + dz * Math.cos(b.turn)) < 0.2 && Math.abs(b.turn - s.turn) < 0.01 && along < b.size[0] / 2 + 0.9;
  }));
  expect(inTheWay).toEqual([]);
});

test('no wall at the street has two plain bays side by side, and short walls have none', () => {
  // No neighbor opens into the space behind the old cinema's columns, so it counts as inside.
  const inBuilding = insideAny([...dressed.map((d) => d.building.outer), ...strandSpace(dressed.map((d) => d.building))]);
  const bad: string[] = [];
  let plain = 0;
  // Doors from the building kit are openings too.
  const { saad, safia } = metropoleWalls(area.buildings)!;
  const photographed = new Set([saad.seed, safia.seed]);
  const openings = [...shops, ...pieces.map((p) => ({ ...p, size: [0] }))];
  for (const { building, facade } of dressed) {
    if (facade.ground !== 'shops' || entrancesOf(building).length) continue;
    for (const wall of wallsOf(building, [])) {
      // The walls of Le Metropole at the junction follow photos, not this rule: see metropole.test.ts.
      if (building.id === METROPOLE && (isCorner(wall) || photographed.has(wall.seed))) continue;
      // The closed cinema behind the columns: see strand.test.ts.
      if (building.id === STRAND) continue;
      const bays = bayCount(wall.length, facade.bay);
      const bay = wall.length / Math.max(1, bays);
      const own = openings.flatMap((s) => {
        if (Math.abs(s.turn - wall.turn) >= 0.01) return [];
        const [dx, dz] = [s.at[0] - wall.a[0], s.at[2] - wall.a[1]];
        const along = dx * wall.dir[0] + dz * wall.dir[1];
        return Math.abs(dx * wall.normal[0] + dz * wall.normal[1]) < 0.1 ? [{ along, half: Math.max(bay, s.size[0]!) / 2 }] : [];
      });
      let before = false;
      for (let i = 0; i < bays; i++) {
        const along = (i + 0.5) * bay;
        const front: [number, number] = [wall.a[0] + wall.dir[0] * along + wall.normal[0] * 0.6, wall.a[1] + wall.dir[1] * along + wall.normal[1] * 0.6];
        const empty = !inBuilding(front) && !own.some((s) => Math.abs(s.along - along) < s.half);
        if (empty) plain++;
        if (empty && (before || bays < 4)) bad.push(`${building.id} ${i}/${bays}`);
        before = empty;
      }
    }
  }
  expect(plain).toBeGreaterThan(300);
  expect(bad).toEqual([]);
});

test('places are not mistaken for shops', () => {
  expect(shopKind({ kind: 'place_of_worship', name: 'مسجد الرحمن' })).toBe('mosque');
  expect(shopKind({ kind: 'hotel', name: 'x' })).toBe('hotel');
  expect(shopKind({ kind: 'travel_agency', name: 'x' })).toBe('office');
});

test('a weapons shop has glass cases, and other sports shops have clothes', () => {
  const sports = area.places.filter((p) => p.kind === 'sports');
  expect(sports.map((p) => [p.id, shopKind(p)])).toEqual(expect.arrayContaining([['node/4513408793', 'cases']]));
  expect(shopKind({ kind: 'sports', name: 'Adidas Outlet' })).toBe('clothes');
});

test('made-up shops stay near real ones', () => {
  const far = shops.filter((s) => isShop(s) && !boards.some((b) => Math.hypot(b.at[0] - s.at[0], b.at[2] - s.at[2]) < 32));
  expect(far).toEqual([]);
});

test('fronts have different widths, some are tall, and every kind is used', () => {
  const widths = new Set(shops.filter(isShop).map((s) => Math.round(s.size[0])));
  expect(widths.size).toBeGreaterThan(4);
  expect(tall.size).toBeGreaterThan(10);
  expect(boxes.length).toBeGreaterThan(400);
  expect(SHOP_KINDS.filter((k) => !shops.some((s) => s.kind === k))).toEqual([]);
});

test('shops known from photos exist on the map and get their own look', () => {
  for (const [id, real] of REAL_SHOPS) {
    // Lettering on landmarks is not placed by shopSigns.
    if (id.startsWith('sign/')) continue;
    const board = boards.find((b) => b.id === id);
    expect(board, id).toBeDefined();
    const own = shops.filter((s) => s.turn === board!.turn && Math.hypot(s.at[0] - board!.at[0], s.at[2] - board!.at[2]) < 0.3);
    if (own[0]?.kind === 'mosque') continue;
    // A door and a row of windows, each an opening of its own.
    if (real.panes) {
      const around = shops.filter((s) => s.turn === board!.turn && s.color === real.clad && Math.hypot(s.at[0] - board!.at[0], s.at[2] - board!.at[2]) < board!.maxWidth * 0.75);
      expect([around.length > 3, around.filter((s) => !s.part).length, new Set(around.map((s) => `${s.look} ${s.wall}`)).size], id).toEqual([true, 1, 1]);
      continue;
    }
    // Dark wood around the glass, in a front of another color.
    if (real.cloth) {
      expect(own.map((s) => s.color), id).toEqual([WOOD]);
      continue;
    }
    expect(own.map((s) => s.color), id).toEqual(real.tall ? [real.clad ?? real.board, real.clad ?? real.board] : [real.clad ?? real.board]);
  }
});

test('awnings hang on shops only', () => {
  const place = (kind: string) => ({ id: 'x', kind, name: 'x' });
  expect(['clothes', 'bakery'].map((k) => mayHaveAwning(place(k)))).toEqual([true, true]);
  expect(['place_of_worship', 'bank', 'hotel', 'cinema'].map((k) => mayHaveAwning(place(k)))).toEqual([false, false, false, false]);
});

/** Where something is along and out from a wall that faces `turn`. */
const onWall = ([x, , z]: readonly [number, number, number], turn: number) => ({
  along: x * Math.cos(turn) - z * Math.sin(turn), out: x * Math.sin(turn) + z * Math.cos(turn),
});

test('no two parts of a shop front end in the same plane, which would show as a comb of stripes', () => {
  const near = new Map<string, typeof boxes>();
  for (const b of boxes) {
    const key = `${b.turn.toFixed(4)}/${Math.round(onWall(b.at, b.turn).out)}`;
    near.set(key, [...(near.get(key) ?? []), b]);
  }
  const bad: string[] = [];
  let pairs = 0;
  const range = (middle: number, size: number) => [middle - size / 2, middle + size / 2] as const;
  const overlap = (a: readonly [number, number], b: readonly [number, number]) => Math.min(a[1], b[1]) - Math.max(a[0], b[0]);
  for (const group of near.values()) {
    const placed = group.map((b) => {
      const { along, out } = onWall(b.at, b.turn);
      return { b, ends: range(along, b.size[0]), up: range(b.at[1], b.size[1]), out: range(out, b.size[2]) };
    }).toSorted((p, q) => p.ends[0] - q.ends[0]);
    placed.forEach((p, i) => {
      for (const q of placed.slice(i + 1)) {
        if (q.ends[0] > p.ends[1]) break;
        if (overlap(p.up, q.up) < 0.01 || overlap(p.out, q.out) < 0.01) continue;
        pairs++;
        if ([0, 1].some((k) => Math.abs(p.ends[k]! - q.ends[k]!) < 0.005)) bad.push(`${p.b.at.map((n) => n.toFixed(1)).join()} ${p.b.size.map((n) => n.toFixed(2)).join()} and ${q.b.size.map((n) => n.toFixed(2)).join()}`);
      }
    });
  }
  expect(pairs).toBeGreaterThan(1000);
  expect(bad).toEqual([]);
});

/** A house door is narrower than its rectangle: material.ts leaves out what is beside its stone frame. */
const drawnHalf = ({ kind, size }: Shop) => (kind === 'entry' ? Math.min(0.85, size[0] * 0.36) + 0.2 : size[0] / 2);

test('no rain pipe runs in front of a shop, a door or a sign', () => {
  const pipes = dressed.flatMap(({ building, facade }) =>
    buildFront(building, facade, area.buildings.filter((o) => o.id !== building.id), tall, bare).boxes.filter((b) => b.size[0] === 0.11 && b.size[2] === 0.11));
  expect(pipes.length).toBeGreaterThan(1000);
  const things = [
    ...shops.filter((s) => s.kind !== 'barred' && s.kind !== 'shutters').map((s) => ({ what: s.kind as string, at: s.at, turn: s.turn, half: drawnHalf(s), low: s.at[1], high: s.at[1] + s.size[1] })),
    ...boards.map((b) => ({ what: b.name, at: b.at, turn: b.turn, half: Math.min(b.maxWidth, estimateWidth(b.name, b.size)) / 2, low: b.at[1] - b.size / 2, high: b.at[1] + b.size / 2 })),
  ];
  const bad = pipes.flatMap((p) => things.filter((t) => {
    if (Math.abs(p.at[0] - t.at[0]) > 30 || Math.abs(p.at[2] - t.at[2]) > 30 || Math.abs(p.turn - t.turn) > 0.01) return false;
    const [a, b] = [onWall(p.at, p.turn), onWall(t.at, t.turn)];
    return Math.abs(a.out - b.out) < 0.4 && Math.abs(a.along - b.along) < t.half + 0.055 && p.at[1] - p.size[1] / 2 < t.high && p.at[1] + p.size[1] / 2 > t.low;
  }).map((t) => `${t.what} at ${t.at.map((n) => n.toFixed(1)).join()}`));
  expect(bad).toEqual([]);
});

test('windows with clothes beside each other show nothing twice', () => {
  const windows = shops.filter(wears);
  /** Between their sides. Four meters is a shop, a house door and a shop. */
  const gapOf = (a: Shop, b: Shop) => Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) - (a.size[0] + b.size[0]) / 2;
  expect(windows.length).toBeGreaterThan(50);
  let pairs = 0;
  for (const [i, a] of windows.entries()) {
    const shown = outfits(a);
    for (const b of windows.slice(i + 1).filter((other) => gapOf(a, other) < 4 && Math.abs(a.at[1] - other.at[1]) < 6)) {
      pairs++;
      expect(outfits(b).filter((o) => shown.includes(o)), `${a.kind} at ${a.at.map(Math.round).join()} and ${b.at.map(Math.round).join()}`).toEqual([]);
    }
  }
  expect(pairs).toBeGreaterThan(100);
});

test('shops of one kind beside each other have different shelves', () => {
  const rooms = shops.filter((s) => isShop(s) && !wears(s) && !s.part);
  const gapOf = (a: Shop, b: Shop) => Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) - (a.size[0] + b.size[0]) / 2;
  let pairs = 0;
  for (const [i, a] of rooms.entries()) for (const b of rooms.slice(i + 1)) {
    if (a.kind !== b.kind || gapOf(a, b) >= 4 || Math.abs(a.at[1] - b.at[1]) >= 6) continue;
    pairs++;
    const where = `${a.kind} at ${a.at.map(Math.round).join()} and ${b.at.map(Math.round).join()}`;
    // Both floors of one bank share their wall, and a bank shows nothing else.
    if (!(a.kind === 'bank' && b.upper && rooms[i + 1] === b)) expect(stock(a), where).not.toBe(stock(b));
    if (onStands(a)) expect(onStands(a), where).not.toBe(onStands(b));
  }
  expect(pairs).toBeGreaterThan(20);
});

test('steps of shops beside each other leave no gap that shows the wall', () => {
  // Steps are the only boxes this high and this deep.
  const steps = boxes.filter((b) => b.size[1] === 0.24 && b.size[2] === 0.32);
  expect(steps.length).toBeGreaterThan(100);
  const gaps = steps.flatMap((a, i) => steps.slice(i + 1).filter((b) => Math.abs(a.turn - b.turn) < 0.001).flatMap((b) => {
    const [dx, dz] = [b.at[0] - a.at[0], b.at[2] - a.at[2]];
    const along = Math.abs(dx * Math.cos(a.turn) - dz * Math.sin(a.turn));
    const out = Math.abs(dx * Math.sin(a.turn) + dz * Math.cos(a.turn));
    const gap = along - (a.size[0] + b.size[0]) / 2;
    // Farther apart they belong to different houses.
    return out < 0.01 && gap > -1 && gap < 0.15 ? [gap] : [];
  }));
  expect(gaps.length).toBeGreaterThan(20);
  expect(gaps.filter((g) => g < 0 || g > 0.04)).toEqual([]);
});

test('both floors of a two-floor shop have the same back wall, and show other things', () => {
  const upstairs = shops.filter((s) => s.upper && !s.part);
  expect(upstairs.length).toBeGreaterThan(5);
  for (const above of upstairs) {
    const below = shops.find((s) => !s.upper && s.turn === above.turn && Math.hypot(s.at[0] - above.at[0], s.at[2] - above.at[2]) < 0.1)!;
    expect(backWall(above), `${above.at}`).toBe(backWall(below));
    expect(onStands(above) === null || onStands(above) !== onStands(below), `${above.at}`).toBe(true);
    const shown = new Set(outfits(below));
    expect(outfits(above).filter((o) => shown.has(o))).toEqual([]);
  }
});
