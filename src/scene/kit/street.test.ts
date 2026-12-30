import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { facadesSchema } from '../../shared/facades.ts';
import { areaSchema } from '../../shared/schema.ts';
import { arrange } from '../arrange.ts';
import { landmarkDetails } from '../landmarks.ts';
import { wallsOf } from '../walls.ts';
import { buildFront } from './front.ts';
import { streetDirt } from './wear.ts';
import { DOOR, type Piece, STREET, streetFront } from './street.ts';

const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const area = areaSchema.parse(read('public/data/raml.json'));
const { dressed, signs, fronts: ground } = arrange(area, facadesSchema.parse(read('public/data/facades.json')).facades);
const build = () => dressed.map((d) => buildFront(d.building, d.facade, area.buildings.filter((o) => o.id !== d.building.id), ground.tall));
const built = build();
const upper = built.flatMap((f) => f.pieces);
/** Ledges, pillars and pipes on the same walls. */
const plain = built.flatMap((f) => f.boxes);
const pieces = [...upper, ...ground.pieces];

/** The real size of every shape, from the files. */
type Gltf = { meshes: { name: string; primitives: { attributes: { POSITION: number } }[] }[]; accessors: { min: number[]; max: number[] }[] };
const sizes = new Map<string, { min: number[]; max: number[] }>();
for (const file of new Set(pieces.map((p) => p.kind.split('/')[0]!))) {
  const data = readFileSync(`public/kit/${file}.glb`);
  const { meshes, accessors } = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString('utf8')) as Gltf;
  for (const { name, primitives } of meshes) sizes.set(name, accessors[primitives[0]!.attributes.POSITION]!);
}

const walls = dressed.flatMap(({ building }) => wallsOf(building, []).filter((w) => streetFront(building.id, w)).map((wall) => ({ id: building.id, height: building.height, wall })));
type Spot = { along: number; out: number };
const spotOn = ({ wall }: (typeof walls)[number], [x, , z]: readonly [number, number, number]): Spot => {
  const [dx, dz] = [x - wall.a[0], z - wall.a[1]];
  return { along: dx * wall.dir[0] + dz * wall.dir[1], out: dx * wall.normal[0] + dz * wall.normal[1] };
};
/** The things of a list that hang on a wall. */
const on = <T extends { at: readonly [number, number, number] }>(wall: (typeof walls)[number], list: readonly T[], reach = 0.3) =>
  list.flatMap((thing) => {
    const { along, out } = spotOn(wall, thing.at);
    return along > 0 && along < wall.wall.length && out > -0.05 && out < reach && thing.at[1] < wall.height ? [{ thing, along }] : [];
  });
type Box = { name: string; from: number; to: number; low: number; high: number };
// A piece's own right is toward the wall's start.
const boxOf = ({ thing: { kind, at, scale }, along }: { thing: Piece; along: number }): Box => {
  const { min, max } = sizes.get(`${kind}/detailed`)!;
  return { name: kind, from: along - max[0]! * scale[0], to: along - min[0]! * scale[0], low: at[1] + min[1]! * scale[1], high: at[1] + max[1]! * scale[1] };
};
const marks = [...built.flatMap((f) => f.marks), ...streetDirt(dressed, ground.boxes, ground.pieces)];
const cables = built.flatMap((f) => f.cables);
/** Plain boxes on the front of a wall. Slabs along the whole house are left out by their height: nothing else is that high. */
const plainOn = (wall: (typeof walls)[number]): Box[] => on(wall, plain, 0.6).filter(({ thing }) => Math.abs(thing.turn - wall.wall.turn) < 0.01)
  .map(({ thing: { at, size }, along }) => ({ name: `box ${size.map((v) => v.toFixed(2)).join('x')}`, from: along - size[0] / 2, to: along + size[0] / 2, low: at[1] - size[1] / 2, high: at[1] + size[1] / 2 }));
const meet = (a: Box, b: Box, gap = 0.01) => a.from < b.to - gap && a.to > b.from + gap && a.low < b.high - gap && a.high > b.low + gap;

test('six houses on the street are dressed, and nothing else', () => {
  expect(new Set(walls.map((w) => w.id)).size).toBe(6);
  expect(pieces.length).toBeGreaterThan(250);
  expect(pieces.length).toBeLessThan(700);
  const lost = pieces.filter((p) => !walls.some((w) => on(w, [p]).length));
  expect(lost).toEqual([]);
});

test('every piece is the same on every build', () => {
  expect(build().flatMap((f) => f.pieces)).toEqual(upper);
});

test('no two equal fronts are side by side', () => {
  const start = STREET[0];
  const [dx, dz] = [STREET[1][0] - start[0], STREET[1][1] - start[1]];
  const looks = walls.map((w) => {
    const middle = [w.wall.a[0] + (w.wall.dir[0] * w.wall.length) / 2 - start[0], w.wall.a[1] + (w.wall.dir[1] * w.wall.length) / 2 - start[1]] as const;
    const own = on(w, upper).map(({ thing }) => thing);
    return {
      id: w.id, side: Math.sign(middle[0] * -dz + middle[1] * dx), along: middle[0] * dx + middle[1] * dz,
      // Shutters differ by chance, so what counts is what the house itself has.
      house: [...new Set(own.filter((p) => !/shutters|conditioner/.test(p.kind)).map((p) => `${p.kind} ${p.scale[0].toFixed(1)}`))].toSorted().join(),
    };
  });
  for (const side of [-1, 1]) {
    const row = looks.filter((l) => l.side === side).toSorted((a, b) => a.along - b.along);
    expect(row.length).toBeGreaterThan(2);
    for (const [i, look] of row.entries()) if (i) expect(look.house, `${row[i - 1]!.id} and ${look.id}`).not.toBe(row[i - 1]!.house);
  }
});

test('the two halves of number 47 are not copies of each other', () => {
  const house = walls.find((w) => w.id === 'way/1275993677')!;
  const balconies = on(house, upper).filter(({ thing }) => thing.kind === 'iron-balcony/long');
  const middles = [...new Set(balconies.map(({ along }) => along.toFixed(2)))].map(Number);
  expect(middles).toHaveLength(2);
  const near = (middle: number) => on(house, upper).filter(({ along, thing }) => Math.abs(along - middle) < 4.5 && thing.kind.startsWith('shutters'))
    .map(({ along, thing }) => `${thing.kind} ${(along - middle).toFixed(1)} ${thing.at[1].toFixed(1)}`).toSorted();
  expect(near(middles[0]!)).not.toEqual(near(middles[1]!));
});

test('nothing blocks a sign', () => {
  let boards = 0;
  for (const wall of walls) {
    const boxes = [...on(wall, pieces).map(boxOf), ...plainOn(wall)];
    for (const { thing: sign, along } of on(wall, signs.filter((s) => s.kind === 'shop' || s.kind === 'blade'), 2)) {
      boards++;
      const half = sign.kind === 'shop' ? (sign.maxWidth + 0.25) / 2 : 0.2;
      const board: Box = { name: sign.id, from: along - half, to: along + half, low: sign.at[1] - 0.39, high: sign.at[1] + 0.39 };
      expect(boxes.filter((b) => meet(b, board)).map((b) => `${b.name} on ${sign.id}`)).toEqual([]);
    }
  }
  expect(boards).toBeGreaterThan(15);
});

test('nothing blocks a door or a shop window', () => {
  let openings = 0;
  for (const wall of walls) {
    const boxes = [...on(wall, pieces).map(boxOf), ...plainOn(wall)];
    const shops = on(wall, ground.shops.filter((s) => Math.abs(s.turn - wall.wall.turn) < 0.01)).map(({ thing: s, along }): Box => ({
      name: s.kind, from: along - s.size[0] / 2, to: along + s.size[0] / 2, low: s.at[1], high: s.at[1] + s.size[1],
    }));
    const doors = on(wall, ground.pieces).map(boxOf);
    openings += shops.length + doors.length;
    // The stone around a house door stays clear of the shops beside it.
    for (const door of on(wall, ground.pieces.filter((p) => p.kind === 'door/plain'))) {
      const stone: Box = { name: 'stone', from: door.along - DOOR.stone, to: door.along + DOOR.stone, low: 0, high: DOOR.high };
      expect(shops.filter((s) => meet(s, stone))).toEqual([]);
    }
    for (const opening of [...shops, ...doors]) {
      expect(boxes.filter((b) => meet(b, opening) && !(b.from === opening.from && b.low === opening.low)).map((b) => `${b.name} on ${opening.name}`)).toEqual([]);
    }
  }
  expect(openings).toBeGreaterThan(25);
});

test('neighbors have doors in different colors', () => {
  for (const kind of ['door/plain', 'shopfront/no-sign'] as const) {
    const colors = walls.map((w) => on(w, ground.pieces.filter((p) => p.kind === kind)).map(({ thing }) => thing.color)).filter((c) => c.length);
    expect(new Set(colors.flat()).size).toBe(colors.length);
  }
});

test('open shutters stay inside the ends of a balcony, or clear of it', () => {
  let open = 0;
  for (const wall of walls) {
    const own = on(wall, upper).map(boxOf);
    // Pieces that touch are one balcony.
    const balconies = own.filter((b) => b.name.includes('balcony')).toSorted((a, b) => a.low - b.low || a.from - b.from).reduce<Box[]>((all, b) => {
      const last = all.at(-1);
      if (last && last.low === b.low && b.from - last.to < 0.02) return [...all.slice(0, -1), { ...last, to: b.to }];
      return [...all, b];
    }, []);
    for (const leaf of own.filter((b) => /shutters\/(open|half-open|folding-open)/.test(b.name))) {
      open++;
      const cut = balconies.filter((b) => meet(leaf, b) && (leaf.from < b.from + 0.05 || leaf.to > b.to - 0.05));
      expect(cut.map((b) => `${wall.id}: ${leaf.name} at ${leaf.from.toFixed(1)} and ${b.name}`)).toEqual([]);
    }
  }
  expect(open).toBeGreaterThan(20);
});

test('pieces keep clear of each other', () => {
  for (const wall of walls) {
    const boxes = on(wall, pieces).map(boxOf).filter((b) => !b.name.startsWith('shutters') && !b.name.startsWith('cornice'));
    for (const [i, a] of boxes.entries()) {
      // A window behind a balcony is meant to be there.
      const hit = boxes.slice(i + 1).filter((b) => meet(a, b, 0.05) && !(a.name.includes('balcony') || b.name.includes('balcony')));
      expect(hit.map((b) => `${wall.id}: ${a.name} and ${b.name}`)).toEqual([]);
    }
    const units = boxes.filter((b) => b.name.startsWith('air'));
    const others = on(wall, pieces).map(boxOf).filter((b) => !b.name.startsWith('air'));
    for (const unit of units) expect(others.filter((b) => meet(unit, b, 0.02)).map((b) => `${wall.id}: ${unit.name} and ${b.name}`)).toEqual([]);
  }
});

test('rain marks and dirt are the same on every build, and only on this street', () => {
  expect(build().flatMap((f) => f.marks)).toEqual(built.flatMap((f) => f.marks));
  expect(build().flatMap((f) => f.cables)).toEqual(cables);
  expect(marks.length).toBeGreaterThan(300);
  expect(marks.length).toBeLessThan(1500);
  expect(marks.filter((m) => !walls.some((w) => on(w, [{ at: [m.at[0] + m.dir[0] * m.size[0] / 2, 1, m.at[2] + m.dir[1] * m.size[0] / 2] as const }], 0.6).length))).toEqual([]);
});

test('no two marks on the whole street have the same pattern number', () => {
  // The shader draws each stain from this number. What it draws can only be judged in pictures.
  const seeds = marks.map((m) => m.seed).toSorted((a, b) => a - b);
  expect(seeds.filter((s, i) => i && s - seeds[i - 1]! < 0.005)).toEqual([]);
});

test('every cable ends at a box, a clamp or the roof edge', () => {
  const holders = plain.filter((b) => b.size[0] < 0.3 && b.size[1] < 0.4);
  const held = ([x, y, z]: readonly [number, number, number]) => holders.some(({ at, size }) => Math.hypot(at[0] - x, at[2] - z) < size[2] / 2 + 0.03 && Math.abs(at[1] - y) < size[1] / 2 + 0.01);
  for (const wall of walls) for (const cable of cables) {
    const ends = [cable[0]!, cable.at(-1)!];
    if (on(wall, ends.map((at) => ({ at })), 0.6).length < 2) continue;
    expect(ends.filter((e) => !held(e) && e[1] < wall.height - 0.45).map((e) => `${wall.id} ${e.join()}`)).toEqual([]);
  }
});

test('neighbors have different amounts of wear', () => {
  const [[x, z], [ex, ez]] = STREET;
  const looks = walls.map((w) => {
    const own = on(w, marks.filter((m) => m.kind === 'run'), 0.6).map(({ thing }) => thing);
    const [mx, mz] = [w.wall.a[0] + (w.wall.dir[0] * w.wall.length) / 2 - x, w.wall.a[1] + (w.wall.dir[1] * w.wall.length) / 2 - z];
    return {
      id: w.id, side: Math.sign(mx * (z - ez) + mz * (ex - x)), along: mx * (ex - x) + mz * (ez - z),
      wet: own.reduce((sum, m) => sum + m.size[0] * m.size[1] * m.strength, 0) / (w.wall.length * w.height),
    };
  });
  for (const side of [-1, 1]) {
    const row = looks.filter((l) => l.side === side).toSorted((a, b) => a.along - b.along);
    for (const [i, look] of row.entries()) if (i) expect(Math.abs(look.wet - row[i - 1]!.wet), `${row[i - 1]!.id} and ${look.id}`).toBeGreaterThan(0.02);
  }
});

test('no cable hangs in front of a sign, a door or a shop window', () => {
  expect(cables.length).toBeGreaterThan(20);
  for (const wall of walls) {
    const spots = cables.flatMap((c) => on(wall, c.map((at) => ({ at })), 0.6));
    const openings: Box[] = [
      ...on(wall, signs.filter((s) => s.kind === 'shop'), 2).map(({ thing: s, along }) => ({ name: s.id, from: along - s.maxWidth / 2, to: along + s.maxWidth / 2, low: s.at[1] - 0.39, high: s.at[1] + 0.39 })),
      ...on(wall, ground.shops.filter((s) => Math.abs(s.turn - wall.wall.turn) < 0.01)).map(({ thing: s, along }) => ({ name: s.kind, from: along - s.size[0] / 2, to: along + s.size[0] / 2, low: s.at[1], high: s.at[1] + s.size[1] })),
      ...on(wall, ground.pieces).map(boxOf),
    ];
    for (const { thing: { at }, along } of spots) {
      expect(openings.filter((o) => along > o.from && along < o.to && at[1] > o.low && at[1] < o.high).map((o) => `${wall.id}: ${o.name}`)).toEqual([]);
    }
  }
});

test('no cable goes through a rib, a pillar, a ledge or a rain pipe', () => {
  // Some houses get ribs of their own from landmarks.ts.
  const solid = [...plain, ...dressed.flatMap((d) => landmarkDetails(d.building, d.facade).boxes)].filter((b) => !(b.size[0] < 0.3 && b.size[1] < 0.4));
  for (const wall of walls) {
    const near = on(wall, solid.map((b) => ({ ...b, at: [b.at[0], 1, b.at[2]] as const, up: b.at[1] })), 0.6).map(({ thing, along }) => ({ ...thing, along, out: spotOn(wall, thing.at).out }));
    for (const cable of cables) {
      if (!on(wall, [{ at: cable[0]! }], 0.6).length) continue;
      const points = cable.slice(1).flatMap((b, i) => [0, 0.25, 0.5, 0.75, 1].map((t) => cable[i]!.map((v, k) => v + (b[k]! - v) * t) as [number, number, number]));
      const hits = points.flatMap((p) => {
        const { along, out } = spotOn(wall, p);
        return near.filter((b) => Math.abs(along - b.along) < b.size[0] / 2 && Math.abs(p[1] - b.up) < b.size[1] / 2 && Math.abs(out - b.out) < b.size[2] / 2)
          .map((b) => `${wall.id}: ${b.size.map((v) => v.toFixed(2)).join('x')} at ${b.along.toFixed(1)}, ${b.up.toFixed(1)}`);
      });
      expect([...new Set(hits)]).toEqual([]);
    }
  }
});

test('cables along the first floor hang above the shutters', () => {
  const along = cables.filter((c) => Math.abs(c[0]![1] - c.at(-1)![1]) < 1);
  expect(along.length).toBeGreaterThan(15);
  for (const wall of walls) {
    const leaves = on(wall, upper.filter((p) => p.kind.startsWith('shutters/'))).map(boxOf);
    const hits = along.flatMap((c) => on(wall, c.map((at) => ({ at })), 1)).flatMap(({ thing: { at }, along: x }) =>
      leaves.filter((l) => x > l.from && x < l.to && at[1] > l.low && at[1] < l.high).map((l) => `${wall.id} ${l.name} ${(l.high - at[1]).toFixed(2)}`));
    expect(hits).toEqual([]);
  }
});
