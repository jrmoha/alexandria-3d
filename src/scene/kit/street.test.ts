import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { facadesSchema } from '../../shared/facades.ts';
import { distToLine, type Pt } from '../../shared/geometry.ts';
import { areaSchema } from '../../shared/schema.ts';
import { arrange } from '../arrange.ts';
import { landmarkDetails } from '../landmarks.ts';
import { wallsOf } from '../walls.ts';
import { buildFront, floorsOf } from './front.ts';
import { LOAD_FROM } from './StreetKit.tsx';
import { bayCount, windowOf } from './layout.ts';
import { streetDirt } from './wear.ts';
import { DOOR, houseNumber, type Piece, streetFront } from './street.ts';
import { HASSAN_FADALY, isAt, LEFT_OUT, NABI_DANIEL, placeOn, SAAD, SIDES, SIDES_LEFT_OUT, STREETS, TALAAT_NOAMAN } from './streets.ts';

const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const area = areaSchema.parse(read('public/data/raml.json'));
const { dressed, signs, fronts: ground } = arrange(area, facadesSchema.parse(read('public/data/facades.json')).facades);
const build = () => dressed.map((d) => buildFront(d.building, d.facade, area.buildings.filter((o) => o.id !== d.building.id), ground.tall, ground.bare));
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

/** Side walls of corner houses stand on no street of the kit. */
const SIDE: (typeof STREETS)[number] = { name: 'side walls', line: [], walls: [] };
const isSide = (id: string, wall: ReturnType<typeof wallsOf>[number]) => SIDES.some((place) => isAt(place, id, wall));
const walls = dressed.flatMap(({ building, facade }) => wallsOf(building, []).filter((w) => streetFront(building.id, facade, w)).map((wall) => {
  if (isSide(building.id, wall)) return { id: building.id, height: building.height, wall, street: SIDE, along: 0, side: 1 as const };
  const street = STREETS.find(({ line }) => placeOn(line, wall))!;
  return { id: building.id, height: building.height, wall, street, ...placeOn(street.line, wall)! };
}));
/** The walls on each side of each street, in order. */
const rows = STREETS.flatMap((street) => ([-1, 1] as const).map((side) => walls.filter((w) => w.street === street && w.side === side).toSorted((a, b) => a.along - b.along)));
type Spot = { along: number; out: number };
const spotOn = ({ wall }: (typeof walls)[number], [x, , z]: readonly [number, number, number]): Spot => {
  const [dx, dz] = [x - wall.a[0], z - wall.a[1]];
  return { along: dx * wall.dir[0] + dz * wall.dir[1], out: dx * wall.normal[0] + dz * wall.normal[1] };
};
/** The things of a list that hang on a wall. */
const on = <T extends { at: readonly [number, number, number] }>(wall: (typeof walls)[number], list: readonly T[], reach = 0.3) =>
  list.flatMap((thing) => {
    const { along, out } = spotOn(wall, thing.at);
    return along > 0 && along < wall.wall.length && out > -0.05 && out < reach && thing.at[1] < wall.height ? [{ thing, along, off: out }] : [];
  });
type Box = { name: string; from: number; to: number; low: number; high: number; out?: number };
// A piece's own right is toward the wall's start.
const boxOf = ({ thing: { kind, at, scale }, along, off = 0 }: { thing: Piece; along: number; off?: number }): Box => {
  const { min, max } = sizes.get(`${kind}/detailed`)!;
  return { name: kind, from: along - max[0]! * scale[0], to: along - min[0]! * scale[0], low: at[1] + min[1]! * scale[1], high: at[1] + max[1]! * scale[1], out: off + max[2]! * scale[2] };
};
const marks = [...built.flatMap((f) => f.marks), ...streetDirt(dressed, ground.boxes, ground.pieces)];
const cables = built.flatMap((f) => f.cables);
/** Plain boxes on the front of a wall. Slabs along the whole house are left out by their height: nothing else is that high. */
const plainOn = (wall: (typeof walls)[number]): Box[] => on(wall, plain, 0.6).filter(({ thing }) => Math.abs(thing.turn - wall.wall.turn) < 0.01)
  .map(({ thing: { at, size }, along, off }) => ({ out: off + size[2] / 2, name: `box ${size.map((v) => v.toFixed(2)).join('x')}`, from: along - size[0] / 2, to: along + size[0] / 2, low: at[1] - size[1] / 2, high: at[1] + size[1] / 2 }));
const meet = (a: Box, b: Box, gap = 0.01) => a.from < b.to - gap && a.to > b.from + gap && a.low < b.high - gap && a.high > b.low + gap;

/** The houses that batch C described from photos. */
const SIX = ['way/1275993677', 'gen/way/29230136/9/r/4', 'way/1275993679', 'way/1050646529', 'way/1050646528', 'way/1284300574'];

test('the streets have the same lines as on the map', () => {
  const lineOf = (id: string) => area.streets.find((s) => s.id === id)!.line;
  const known: [readonly Pt[], string[]][] = [
    [SAAD, ['way/29230136']],
    [NABI_DANIEL, ['way/25380975', 'way/1283326434', 'way/1283326435']],
    [TALAAT_NOAMAN, ['way/97409669', 'way/97409640']],
    [HASSAN_FADALY, ['way/178199821']],
  ];
  expect(known.map(([line]) => line)).toEqual(STREETS.map((s) => s.line));
  for (const [whole, ids] of known) {
    const parts = ids.map(lineOf);
    // Each part starts where the one before it ends. Only Mohamed Talaat Noaman Street has a gap, where it crosses the two lanes of another street.
    const gap = whole === TALAAT_NOAMAN;
    for (const [i, line] of parts.entries()) if (i && !gap) expect(line[0]).toEqual(parts[i - 1]!.at(-1));
    expect(parts.flatMap((line, i) => (i && !gap ? line.slice(1) : line))).toEqual(whole);
  }
});

test.each(STREETS)('every house on $name is dressed, or left out for a reason', ({ name, line, walls: listed }) => {
  // Only buildings around the street, because comparing every pair on the map takes seconds.
  const around = (o: { outer: readonly Pt[] }) => o.outer.some((p) => distToLine(p, line) < 40);
  const close = area.buildings.filter(around);
  const facing = dressed.filter((d) => around(d.building)).flatMap(({ building, facade }) => wallsOf(building, close.filter((o) => o.id !== building.id))
    // Wider than the limit in the code, so that a house just past it is noticed.
    .filter((w) => w.open && w.length >= 2 && placeOn(line, w, 20)).map((wall) => ({ id: building.id, short: wall.length < 3, dressed: streetFront(building.id, facade, wall) !== null, near: placeOn(line, wall) !== null, at: wall.a })));
  const houses = new Set(walls.filter((w) => w.street.name === name).map((w) => w.id));
  // The two long streets have more than 35, and the two short ones more than 10.
  expect(facing.length).toBeGreaterThan(line === SAAD || line === NABI_DANIEL ? 35 : 10);
  expect(facing.length).toBeGreaterThanOrEqual(listed.length);
  // A part that stands farther back or is narrow may stay plain, if the front of the same house is dressed.
  const fine = facing.filter((w) => (LEFT_OUT.has(w.id) ? !w.dressed : w.dressed || ((!w.near || w.short) && houses.has(w.id))));
  expect(facing.filter((w) => !fine.includes(w)).map((w) => `${w.id} at ${w.at.map(Math.round).join()}`)).toEqual([]);
});

test('side walls of corner houses match the front', () => {
  const sides = walls.filter((w) => w.street === SIDE);
  expect(sides.map((w) => w.id).toSorted()).toEqual(SIDES.map(([, , id]) => id).toSorted());
  let balconies = 0;
  for (const { id, wall } of sides) {
    const { facade } = dressed.find((d) => d.building.id === id)!;
    const front = walls.find((w) => w.id === id && w.street !== SIDE)!;
    const [a, b] = [streetFront(id, facade, front.wall)!, streetFront(id, facade, wall)!];
    for (const same of ['heads', 'cornice', 'shutters', 'door', 'roller', 'wet'] as const) expect(b[same], `${id}: ${same}`).toEqual(a[same]);
    // Paint of a whole floor goes on around the corner. A tenant's own part of it doesn't.
    expect(b.tenant?.wall, `${id}: paint`).toBe(a.tenant?.around ? a.tenant.wall : undefined);
    // Shop signs hang below the first ledge or in front of a shop of two floors. No balcony may reach over one.
    const own = on(walls.find((w) => w.wall === wall)!, upper).map(boxOf).filter((p) => p.name.includes('balcony'));
    balconies += own.length;
    const boards = on(walls.find((w) => w.wall === wall)!, signs.filter((s) => s.kind === 'shop'), 1.6)
      .map(({ thing: s, along }): Box => ({ name: s.id, from: along - s.maxWidth / 2, to: along + s.maxWidth / 2, low: s.at[1] - 0.39, high: s.at[1] + 0.39 }));
    expect(own.flatMap((p) => boards.filter((s) => meet(p, s)).map((s) => `${p.name} over ${s.name}`))).toEqual([]);
    // Nothing reaches past the corner, where it would stand in the air or in the front's own balcony.
    expect(own.filter((p) => p.from < 0 || p.to > wall.length).map((p) => `${id}: ${p.name}`)).toEqual([]);
  }
  expect(balconies).toBeGreaterThan(20);
});

/** From where the walls of the houses on a street are looked at. */
const LOOKS = [
  { name: 'Saad Zaghloul Street', from: 'any street', line: SAAD, lines: area.streets.map((s) => s.line) },
  { name: 'Nabi Daniel Street', from: 'any street', line: NABI_DANIEL, lines: area.streets.map((s) => s.line) },
  { name: 'Mohamed Talaat Noaman Street', from: 'any street', line: TALAAT_NOAMAN, lines: area.streets.map((s) => s.line) },
  { name: 'Dr Hassan Fadaly Street', from: 'any street', line: HASSAN_FADALY, lines: area.streets.map((s) => s.line) },
];
test.each(LOOKS)('every wall of a house on $name that you see from $from has the kit, or a reason why not', ({ line: street, lines }) => {
  const side = (p: Pt, q: Pt, r: Pt) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const crosses = (p: Pt, q: Pt, r: Pt, s: Pt) => side(p, q, r) * side(p, q, s) < 0 && side(r, s, p) * side(r, s, q) < 0;
  const edgesOf = ({ outer }: { outer: readonly Pt[] }) => outer.map((p, i) => [p, outer[(i + 1) % outer.length]!] as const);
  // Eyes in the middle of the streets, 3 m apart. Every other building hides what is behind it here, however low it is, so this doesn't find a tower that
  // shows above the roofs.
  const eyes = lines.flatMap((line) => line.slice(1).flatMap((b, i): Pt[] => {
    const a = line[i]!;
    const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3);
    return Array.from({ length: steps }, (_, k) => [a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps]);
  }));
  const FAR = 60;
  const houses = new Set(walls.filter((w) => w.street.line === street).map((w) => w.id));
  const used = new Set<(typeof SIDES_LEFT_OUT)[number]>();
  const missing = dressed.filter((d) => houses.has(d.building.id)).flatMap(({ building, facade }) => {
    const [xs, zs] = [building.outer.map((p) => p[0]), building.outer.map((p) => p[1])];
    const near = (ring: readonly Pt[], by: number) => Math.max(...ring.map((p) => p[0])) > Math.min(...xs) - by && Math.min(...ring.map((p) => p[0])) < Math.max(...xs) + by
      && Math.max(...ring.map((p) => p[1])) > Math.min(...zs) - by && Math.min(...ring.map((p) => p[1])) < Math.max(...zs) + by;
    const others = area.buildings.filter((o) => o.id !== building.id && near(o.outer, FAR));
    // You see a tall part over the lower one in front of it, but not the other way round.
    const own = dressed.filter((d) => d.building.id === building.id && d.building.height >= building.height).map((d) => d.building);
    const edges = [...others, ...own].flatMap(edgesOf);
    const around = eyes.filter((eye) => near([eye], FAR));
    return wallsOf(building, others).filter((w) => w.open && w.length >= 1.5 && !streetFront(building.id, facade, w)).flatMap((w) => {
      const spots = [0.1, 0.5, 0.9].map((t): Pt => [w.a[0] + w.dir[0] * w.length * t + w.normal[0] * 0.2, w.a[1] + w.dir[1] * w.length * t + w.normal[1] * 0.2]);
      const seen = around.filter((eye) => spots.some((s) => (eye[0] - s[0]) * w.normal[0] + (eye[1] - s[1]) * w.normal[1] > 0 && Math.hypot(eye[0] - s[0], eye[1] - s[1]) < FAR && !edges.some(([p, q]) => crosses(eye, s, p, q))));
      const known = SIDES_LEFT_OUT.find((place) => isAt(place, building.id, w));
      if (known) used.add(known);
      return seen.length && !known ? [`${building.id} at ${spots[1]!.map((v) => v.toFixed(1)).join()}, ${w.length.toFixed(1)} m, from ${seen.length * 3} m of street`] : [];
    });
  });
  expect(missing).toEqual([]);
  expect(SIDES_LEFT_OUT.filter((place) => houses.has(place[2]) && !used.has(place))).toEqual([]);
});

test('cornices meet at the outside corners of a house', () => {
  let corners = 0;
  for (const one of walls) for (const two of walls.filter((w) => w.id === one.id)) {
    const end = [one.wall.a[0] + one.wall.dir[0] * one.wall.length, one.wall.a[1] + one.wall.dir[1] * one.wall.length] as const;
    const turned = one.wall.dir[0] * two.wall.dir[1] - one.wall.dir[1] * two.wall.dir[0];
    if (Math.hypot(end[0] - two.wall.a[0], end[1] - two.wall.a[1]) > 0.05 || turned < 0.05) continue;
    const { facade } = dressed.find((d) => d.building.id === one.id)!;
    if (![one, two].every((w) => streetFront(w.id, facade, w.wall)!.cornice)) continue;
    // A spot in the notch, a little inside the edge of the top step.
    const [nx, nz] = [one.wall.normal[0] + two.wall.normal[0], one.wall.normal[1] + two.wall.normal[1]];
    // The tip of a sharp corner stays blunt.
    const out = (Math.acos(one.wall.dir[0] * two.wall.dir[0] + one.wall.dir[1] * two.wall.dir[1]) > 1.7 ? 0.28 : 0.45) / (1 + one.wall.normal[0] * two.wall.normal[0] + one.wall.normal[1] * two.wall.normal[1]);
    const spot = [end[0] + nx * out, one.height + 0.02, end[1] + nz * out] as const;
    corners++;
    const filled = plain.some(({ at, size, turn }) => {
      const [x, z] = [spot[0] - at[0], spot[2] - at[2]];
      return Math.abs(x * Math.cos(turn) - z * Math.sin(turn)) <= size[0] / 2 && Math.abs(x * Math.sin(turn) + z * Math.cos(turn)) <= size[2] / 2 && Math.abs(spot[1] - at[1]) <= size[1] / 2;
    });
    // No block sticks out of the other wall's cornice.
    for (const [mine, other] of [[one, two], [two, one]] as const) {
      const blocks = plain.filter((b) => Math.abs(b.turn - mine.wall.turn) < 1e-6 && Math.abs(b.at[1] - mine.height) < 0.5 && b.size[0] < 1 && b.size[2] <= 0.5 && Math.hypot(b.at[0] - end[0], b.at[2] - end[1]) < 0.7);
      for (const { at, size } of blocks) for (const s of [-1, 1]) for (const t of [-1, 1]) {
        const [x, z] = [at[0] + (mine.wall.dir[0] * s * size[0] + mine.wall.normal[0] * t * size[2]) / 2, at[2] + (mine.wall.dir[1] * s * size[0] + mine.wall.normal[1] * t * size[2]) / 2];
        const beyond = (x - end[0]) * other.wall.normal[0] + (z - end[1]) * other.wall.normal[1];
        expect(beyond, `${one.id}: block of ${size.map((v) => v.toFixed(2)).join('x')}`).toBeLessThan(size[2] + 0.03);
      }
    }
    expect(filled, `${one.id} at ${end.map((v) => v.toFixed(1)).join()}`).toBe(true);
  }
  expect(corners).toBeGreaterThan(10);
});

test('every wall has a number of its own', () => {
  expect(walls.map((w) => houseNumber(w.id, w.wall)).toSorted((a, b) => a - b)).toEqual(walls.map((_, i) => i));
});

test('nothing outside these streets uses the kit', () => {
  expect(pieces.length).toBeGreaterThan(900);
  const onSide = pieces.filter((p) => walls.some((w) => w.street === SIDE && Math.abs(w.wall.turn - p.turn) < 0.01 && on(w, [p]).length)).length;
  expect(pieces.length - onSide).toBeLessThan(5000);
  expect(onSide).toBeLessThan(7000);
  const lost = pieces.filter((p) => !walls.some((w) => on(w, [p]).length));
  expect(lost).toEqual([]);
});

test('the files of the kit are not loaded where the map opens', () => {
  const [x, z] = area.spawn.at;
  expect(Math.min(...pieces.map(({ at }) => Math.hypot(at[0] - x, at[2] - z)))).toBeGreaterThan(LOAD_FROM + 2);
});

test('the six houses of batch C are exactly as they were', () => {
  const six = dressed.flatMap((d, i) => (SIX.includes(d.building.id) ? [built[i]!] : []));
  expect(six).toHaveLength(7);
  // Two of them also have a wall on Nabi Daniel Street, which batch C didn't dress.
  const others = walls.filter((w) => SIX.includes(w.id) && w.street.line !== SAAD);
  const elsewhere = (at: readonly [number, number, number]) => others.some((w) => on(w, [{ at: [at[0], 1, at[2]] as const }], 0.6).length);
  const ofBatchC = six.map(({ pieces: p, marks: m, cables: c }) => [
    p.filter(({ at, turn }) => !others.some((w) => Math.abs(w.wall.turn - turn) < 0.01) || !elsewhere(at)),
    m.filter(({ dir }) => !others.some((w) => w.wall.dir[0] === dir[0] && w.wall.dir[1] === dir[1])),
    c.filter((cable) => !cable.every(elsewhere)),
  ]);
  const rounded = JSON.stringify(ofBatchC, (_, v: unknown) => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 + 0 : v));
  expect(createHash('sha256').update(rounded).digest('hex').slice(0, 16)).toBe('3c6ca69d77fd3ae8');
});

test('every piece is the same on every build', () => {
  expect(build().flatMap((f) => f.pieces)).toEqual(upper);
});

test('no two equal fronts are side by side', () => {
  // Shutters differ by chance, so what counts is what the house itself has.
  const look = (w: (typeof walls)[number]) => [...new Set(on(w, upper).filter(({ thing: p }) => !/shutters|conditioner/.test(p.kind)).map(({ thing: p }) => `${p.kind} ${p.scale[0].toFixed(1)}`))].toSorted().join()
    + JSON.stringify([dressed.find((d) => d.building.id === w.id)!.facade].map(({ wall, balcony, roof, windows }) => [wall, balcony, roof, windows]));
  for (const row of rows) {
    expect(row.length).toBeGreaterThan(2);
    // Omar Effendi is one building in the photos, and two on the map.
    const same = (a: string, b: string) => a === b || [a, b].toSorted().join() === 'way/263558576,way/263558577';
    for (const [i, wall] of row.entries()) if (i && !same(row[i - 1]!.id, wall.id)) expect(look(wall), `${row[i - 1]!.id} and ${wall.id}`).not.toBe(look(row[i - 1]!));
  }
});

test('the two halves of number 47 are not copies of each other', () => {
  const house = walls.find((w) => w.id === 'way/1275993677' && w.street.line === SAAD)!;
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
    // Signs of the house around the corner hang farther out.
    for (const { thing: sign, along } of on(wall, signs.filter((s) => s.kind === 'shop' || s.kind === 'blade'), 1.6)) {
      boards++;
      const half = sign.kind === 'shop' ? (sign.maxWidth + 0.25) / 2 : 0.2;
      const board: Box = { name: sign.id, from: along - half, to: along + half, low: sign.at[1] - 0.39, high: sign.at[1] + 0.39 };
      // A sign that hangs out starts about 0.23 m from the wall, so flat things fit behind it. An open shutter may touch
      // its corner by up to 4 cm, as at Dream 2000. That doesn't cover the name.
      const starts = sign.kind === 'blade' ? spotOn(wall, sign.at).out - (sign.maxWidth + 0.25) / 2 + 0.04 : 0;
      expect(boxes.filter((b) => meet(b, board) && (b.out ?? Infinity) > starts).map((b) => `${b.name} on ${sign.id}`)).toEqual([]);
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
  for (const { name } of STREETS) for (const kind of ['door/plain', 'shopfront/no-sign'] as const) {
    // One house has one color, also if two of its walls are on the street.
    const there = walls.filter((w) => w.street.name === name);
    const colors = [...new Set(there.map((w) => w.id))].map((id) => there.filter((w) => w.id === id).flatMap((w) => on(w, ground.pieces.filter((p) => p.kind === kind)).map(({ thing }) => thing.color))).filter((c) => c.length);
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

test('rain marks and dirt are the same on every build, and only on these streets', () => {
  expect(build().flatMap((f) => f.marks)).toEqual(built.flatMap((f) => f.marks));
  expect(build().flatMap((f) => f.cables)).toEqual(cables);
  expect(marks.length).toBeGreaterThan(300);
  // None hangs in the air above the edge wall on the roof, which is 0.8 m high.
  const floating = walls.flatMap((w) => marks.filter((m) => m.dir[0] === w.wall.dir[0] && m.dir[1] === w.wall.dir[1] && m.at[1] + m.size[1] > w.height + 0.81
    && on(w, [{ at: [m.at[0] + m.dir[0] * m.size[0] / 2, 1, m.at[2] + m.dir[1] * m.size[0] / 2] as const }], 0.3).length).map((m) => `${w.id}: ${(m.at[1] + m.size[1]).toFixed(1)} of ${w.height}`));
  expect(floating).toEqual([]);
  const onSide = marks.filter((m) => walls.some((w) => w.street === SIDE && w.wall.dir[0] === m.dir[0] && w.wall.dir[1] === m.dir[1] && on(w, [{ at: [m.at[0] + m.dir[0] * m.size[0] / 2, 1, m.at[2] + m.dir[1] * m.size[0] / 2] as const }], 0.6).length)).length;
  expect(marks.length - onSide).toBeLessThan(8000);
  expect(onSide).toBeLessThan(11500);
  expect(marks.filter((m) => !walls.some((w) => on(w, [{ at: [m.at[0] + m.dir[0] * m.size[0] / 2, 1, m.at[2] + m.dir[1] * m.size[0] / 2] as const }], 0.6).length))).toEqual([]);
});

test('no two marks on these streets have the same pattern number', () => {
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
  // By the middle of each mark, because many start exactly at the end of the wall.
  const runs = marks.filter((m) => m.kind === 'run').map((m) => ({ ...m, at: [m.at[0] + (m.dir[0] * m.size[0]) / 2, 1, m.at[2] + (m.dir[1] * m.size[0]) / 2] as const }));
  const wet = (w: (typeof walls)[number]) => on(w, runs).reduce((sum, { thing: m }) => sum + m.size[0] * m.size[1] * m.strength, 0) / (w.wall.length * w.height);
  // Where photos show how worn two neighbors are, that stays, even if it is the same.
  const seen = (id: string) => SIX.includes(id) || dressed.find((d) => d.building.id === id)!.facade.source === 'photo';
  const close = rows.flatMap((row) => row.flatMap((wall, i) => {
    const before = row[i - 1];
    if (!before || before.id === wall.id || (seen(before.id) && seen(wall.id))) return [];
    const apart = Math.abs(wet(wall) - wet(before));
    return apart > 0.02 ? [] : [`${before.id} and ${wall.id}: ${apart.toFixed(3)}`];
  }));
  expect(close).toEqual([]);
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

test('no cable goes through a balcony', () => {
  let checked = 0;
  for (const wall of walls) {
    const balconies = on(wall, upper.filter((p) => p.kind.includes('balcony'))).map(boxOf);
    for (const cable of cables) {
      if (!on(wall, [{ at: cable[0]! }], 0.6).length) continue;
      const points = cable.slice(1).flatMap((b, i) => [0, 0.2, 0.4, 0.6, 0.8].map((t) => spotOn(wall, cable[i]!.map((v, k) => v + (b[k]! - v) * t) as [number, number, number])).map((s, k) => ({ ...s, up: cable[i]![1] + (b[1] - cable[i]![1]) * k * 0.2 })));
      checked++;
      const hit = balconies.filter((b) => points.some((p) => p.along > b.from && p.along < b.to && p.up > b.low && p.up < b.high && p.out < b.out!));
      expect(hit.map((b) => `${wall.id}: ${b.name} from ${b.from.toFixed(1)}`)).toEqual([]);
    }
  }
  expect(checked).toBeGreaterThan(50);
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

test('no shutter goes through a balcony that became a room, and no cable goes through it or close over it', () => {
  let rooms = 0;
  for (const wall of walls) {
    // The glass of a room is the only glass this deep.
    const glass = on(wall, plain.filter((b) => b.glass && b.size[2] > 0.7), 1).filter(({ thing }) => Math.abs(thing.turn - wall.wall.turn) < 0.01)
      .map(({ thing: { at, size }, along }): Box => ({ name: 'room', from: along - size[0] / 2, to: along + size[0] / 2, low: at[1] - size[1] / 2, high: at[1] + size[1] / 2 }));
    rooms += glass.length;
    const leaves = on(wall, upper.filter((p) => p.kind.startsWith('shutters/'))).map(boxOf);
    for (const room of glass) {
      // A cable that passes behind the edge of the roof looks as if it goes in, so none is close above it either.
      expect(leaves.filter((l) => meet(l, room, 0.02)).map((l) => `${wall.id}: ${l.name} at ${l.from.toFixed(1)}, ${l.low.toFixed(1)}, room ${room.from.toFixed(1)} to ${room.to.toFixed(1)}`)).toEqual([]);
      const inside = cables.flatMap((c) => on(wall, c.map((at) => ({ at })), 1)).filter(({ thing: { at }, along }) => along > room.from && along < room.to && at[1] > room.low && at[1] < room.high + 1.2);
      expect(inside.map(({ thing: { at } }) => `${wall.id}: ${at.map((v) => v.toFixed(1)).join()}`)).toEqual([]);
    }
  }
  expect(rooms).toBeGreaterThan(20);
});

test('signs of doctors hang on Saad Zaghloul Street, and cover no window, balcony, shop sign or cable', () => {
  const boards = built.flatMap((f) => f.plates).filter((b) => b.size[1] > 0.6 && b.size[2] === 0.05 && b.size[0] > 1.2);
  const street = walls.filter((w) => w.street.line === SAAD);
  expect(boards.length).toBeGreaterThan(40);
  // Both kinds: flat on the wall, and sticking out.
  const flat = boards.filter((b) => walls.some((w) => Math.abs(b.turn - w.wall.turn) < 0.01 && on(w, [b]).length));
  expect(flat.length).toBeGreaterThan(boards.length / 5);
  expect(flat.length).toBeLessThan((boards.length * 4) / 5);
  // No more than the photos show.
  const most = { 'gen/way/29230136/9/r/4': 1, 'way/1050646529': 1, 'way/1275993677': 2, 'way/1287095285': 1, 'way/559460421': 0, 'way/263558577': 0 };
  for (const [id, count] of Object.entries(most)) expect(boards.filter((b) => street.some((w) => w.id === id && on(w, [b], 1.3).length)).length, id).toBeLessThanOrEqual(count);
  expect(boards.filter((b) => !street.some((w) => on(w, [b], 1.3).length))).toEqual([]);
  // Many heights, and not only the ones between the floors.
  expect(new Set(boards.map((b) => b.at[1].toFixed(1))).size).toBeGreaterThan(boards.length / 3);
  const ribs = dressed.filter((d) => street.some((w) => w.id === d.building.id)).flatMap((d) => landmarkDetails(d.building, d.facade).boxes);
  for (const wall of street) {
    // Some houses have two parts, with one id and other heights.
    const { facade, building } = dressed.find((d) => d.building.id === wall.id && d.building.height === wall.height)!;
    const { floors, each } = floorsOf(building, facade);
    const bays = bayCount(wall.wall.length, facade.bay);
    const bay = wall.wall.length / bays;
    const { half, low, high } = windowOf(facade);
    const windows = Array.from({ length: floors * bays }, (_, i): Box => {
      const [middle, floor] = [((i % bays) + 0.5) * bay, Math.floor(i / bays)];
      return { name: 'window', from: middle - half * bay, to: middle + half * bay, low: (floor + low) * each, high: (floor + high) * each };
    });
    const turned = (turn: number) => Math.abs(Math.sin(turn - wall.wall.turn)) > 0.5;
    const mine = on(wall, boards, 1.3).map((b) => ({ ...b, half: turned(b.thing.turn) ? 0.05 : b.thing.size[0] / 2 }));
    const others = [
      ...windows, ...on(wall, pieces).map(boxOf),
      // Slabs and solid rails of old balconies, rooms, pillars, pipes and cable boxes. The ledges between the floors run behind the signs.
      ...on(wall, [...plain, ...ribs].filter((b) => !(b.size[1] <= 0.16 && b.size[0] > wall.wall.length - 0.2)), 1.2).filter(({ thing }) => Math.abs(thing.turn - wall.wall.turn) < 0.01)
        .map(({ thing: { at, size }, along }): Box => ({ name: `box ${size.map((v) => v.toFixed(2)).join('x')}`, from: along - size[0] / 2, to: along + size[0] / 2, low: at[1] - size[1] / 2, high: at[1] + size[1] / 2 })),
      ...on(wall, signs, 2).map(({ thing: s, along }): Box => ({ name: s.name, from: along - s.maxWidth / 2, to: along + s.maxWidth / 2, low: s.at[1] - 0.39, high: s.at[1] + 0.39 })),
      ...cables.flatMap((c) => on(wall, c.map((at) => ({ at })), 0.6)).map(({ thing: { at }, along }): Box => ({ name: 'cable', from: along - 0.02, to: along + 0.02, low: at[1] - 0.02, high: at[1] + 0.02 })),
    ];
    for (const { thing: { at, size }, along, half: side } of mine) {
      const board: Box = { name: 'doctor', from: along - side, to: along + side, low: at[1] - size[1] / 2, high: at[1] + size[1] / 2 };
      expect(others.filter((o) => meet(o, board)).map((o) => `${wall.id}: ${o.name} at ${along.toFixed(1)}, ${at[1].toFixed(1)}`)).toEqual([]);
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

test('cable boxes of one house do not touch at an inner corner', () => {
  let near = 0;
  for (const { boxes } of built) {
    const cased = boxes.filter((b) => b.size[0] === 0.24 && b.size[1] === 0.34);
    for (const [i, a] of cased.entries()) for (const b of cased.slice(i + 1)) {
      const [dx, dy, dz] = [b.at[0] - a.at[0], b.at[1] - a.at[1], b.at[2] - a.at[2]];
      if (Math.hypot(dx, dz) > 0.6 || Math.abs(dy) >= 0.34) continue;
      near++;
      // Apart along one of the sides of either box.
      const gap = Math.max(...[a.turn, a.turn + Math.PI / 2, b.turn, b.turn + Math.PI / 2].map((turn) => {
        const reach = [a, b].reduce((sum, box) => sum + (Math.abs(Math.cos(box.turn - turn)) * box.size[0] + Math.abs(Math.sin(box.turn - turn)) * box.size[2]) / 2, 0);
        return Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn)) - reach;
      }));
      expect(gap, a.at.map((v) => v.toFixed(1)).join()).toBeGreaterThan(0.01);
    }
  }
  expect(near).toBeGreaterThan(0);
});

test('the sills of windows do not stick out under a balcony around a whole house', () => {
  const { building, facade } = dressed.find((d) => d.building.id === 'gen/way/1283326434/1/r/61')!;
  const { boxes, parts } = built[dressed.findIndex((d) => d.building.id === building.id)]!;
  const under = boxes.filter((b) => b.size[1] === 0.14 && b.size[2] === 1.4).map((b) => b.at[1] - 0.07);
  const { low, high } = windowOf(facade);
  // The sill reaches 11% of the window's height below it, see the frame in parts.ts.
  const sills = parts.filter((p) => p.kind === 'frame' && p.at[1] > 3).map((p) => p.at[1] - p.scale[1] * 0.11);
  expect(high - low).toBeGreaterThan(0);
  expect(under.length).toBeGreaterThan(3);
  for (const floor of under) expect(sills.filter((y) => y < floor - 0.02 && y > floor - 0.5)).toEqual([]);
});

test.each(['way/1008650744', 'way/1138756359'])('no pillar between windows of %s reaches over a window', (id) => {
  const { building, facade } = dressed.find((d) => d.building.id === id)!;
  const ribs = built[dressed.findIndex((d) => d.building.id === building.id)]!.boxes.filter((b) => b.size[2] === 0.14 && b.size[1] > 10);
  let seen = 0;
  for (const wall of wallsOf(building, []).map((w) => ({ id, height: building.height, wall: w, street: SIDE, along: 0, side: 1 as const }))) {
    const bays = bayCount(wall.wall.length, facade.bay);
    if (!bays) continue;
    const bay = wall.wall.length / bays;
    const half = windowOf(facade).half * bay;
    for (const { thing, along } of on(wall, ribs)) {
      if (Math.abs(thing.turn - wall.wall.turn) > 0.01) continue;
      seen++;
      for (let i = 0; i < bays; i++) expect(Math.abs((i + 0.5) * bay - along)).toBeGreaterThan(half + thing.size[0] / 2);
    }
  }
  expect(seen).toBeGreaterThan(10);
});

test('no cable box sits in a window head', () => {
  const heads = upper.filter((p) => p.kind.includes('-head/'));
  let boxes = 0;
  for (const wall of walls) {
    const own = [
      ...on(wall, heads).map(boxOf),
      // A ledge over a window is a plain slab.
      ...on(wall, plain.filter((b) => b.size[1] === 0.15 && b.size[2] === 0.2)).map(({ thing: { at, size }, along }): Box => ({ name: 'ledge', from: along - size[0] / 2, to: along + size[0] / 2, low: at[1] - size[1] / 2, high: at[1] + size[1] / 2 })),
    ];
    // Not the ones on the wall of a neighbor, which can hang in front of this one at a corner.
    const cased = on(wall, plain.filter((b) => b.size[0] === 0.24 && b.size[1] === 0.34 && Math.abs(b.turn - wall.wall.turn) < 0.01), 0.6).map(({ thing: { at, size }, along }): Box => ({ name: 'cable box', from: along - size[0] / 2, to: along + size[0] / 2, low: at[1] - size[1] / 2, high: at[1] + size[1] / 2 }));
    boxes += cased.length;
    expect(cased.flatMap((b) => own.filter((h) => meet(b, h, 0)).map((h) => `${wall.id}: ${h.name}, box ${b.from.toFixed(2)} to ${b.to.toFixed(2)}, head ${h.from.toFixed(2)} to ${h.to.toFixed(2)}, up ${b.low.toFixed(2)} to ${b.high.toFixed(2)} and ${h.low.toFixed(2)} to ${h.high.toFixed(2)}`))).toEqual([]);
  }
  expect(boxes).toBeGreaterThan(100);
});
