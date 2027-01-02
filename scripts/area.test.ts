import { readFileSync } from 'node:fs';
import type { FeatureCollection } from 'geojson';
import { expect, test } from 'vitest';
import { distToLine, inRing, type Pt, ringArea, ringCentroid } from '../src/shared/geometry.ts';
import { project } from '../src/shared/projection.ts';
import { distToTram, tramTracks } from '../src/shared/tram.ts';
import { facadesSchema } from '../src/shared/facades.ts';
import { GROUNDS } from '../src/scene/groundsPlace.ts';
import { GATE } from '../src/scene/medicinePlace.ts';
import { overtureSchema } from './overture.ts';
import { outlinesSchema, placeOutlines } from './open-buildings.ts';
import { heightMapSchema } from './satellite.ts';
import { buildArea, checkRoads, heightOf, joinTracks, offRoads, overridesSchema } from './area.ts';

const load = () => JSON.parse(readFileSync('data/raw/raml.geojson', 'utf8')) as FeatureCollection;
const heights = heightMapSchema.parse(JSON.parse(readFileSync('data/raw/heights.json', 'utf8')));
const overrides = overridesSchema.parse(JSON.parse(readFileSync('data/overrides.json', 'utf8')));
const outlines = outlinesSchema.parse(JSON.parse(readFileSync('data/raw/outlines.json', 'utf8')));
const { facades } = facadesSchema.parse(JSON.parse(readFileSync('data/facades.json', 'utf8')));
const pinned = new Set(Object.keys(facades).filter((id) => id.startsWith('gen/')));
const mix = { outlines, shops: overtureSchema.parse(JSON.parse(readFileSync('data/raw/overture.json', 'utf8'))), pinned };
const area = buildArea(load(), overrides, heights, mix);
const real = area.buildings.filter((b) => !b.id.startsWith('gen/') && !b.id.startsWith('gob/'));
const traced = area.buildings.filter((b) => b.id.startsWith('gob/'));
const filler = area.buildings.filter((b) => b.id.startsWith('gen/'));

test('height order: override, tag, levels, satellite, generated', () => {
  const tags = { height: '20 m', levels: '5' };
  expect(heightOf('way/1', tags, 30)).toEqual({ height: 30, heightSource: 'override' });
  expect(heightOf('way/1', tags)).toEqual({ height: 20, heightSource: 'tag' });
  expect(heightOf('way/1', { levels: '5' })).toEqual({ height: 20, heightSource: 'levels' });
  expect(heightOf('way/1', { levels: '5' }, undefined, 3)).toEqual({ height: 20, heightSource: 'levels' });
  expect(heightOf('way/1', {}, undefined, 3)).toEqual({ height: 12, heightSource: 'satellite' });
  for (let i = 0; i < 200; i++) {
    const { height, heightSource } = heightOf(`way/${i}`, {});
    expect(heightSource).toBe('generated');
    expect(height).toBeGreaterThanOrEqual(12);
    expect(height).toBeLessThanOrEqual(24);
  }
});

test('joinTracks joins pieces end to end', () => {
  expect(joinTracks([[[0, 0], [1, 0]], [[5, 5], [6, 5]], [[3, 0], [1, 0]]])).toEqual([[[0, 0], [1, 0], [3, 0]], [[5, 5], [6, 5]]]);
});

test('building twice gives the same result, whatever the input order', () => {
  const raw = load();
  raw.features.reverse();
  expect(JSON.stringify(buildArea(raw, overrides, heights, mix))).toBe(JSON.stringify(area));
});

test('the committed file is up to date', () => {
  expect(readFileSync('public/data/raml.json', 'utf8')).toBe(`${JSON.stringify(area)}\n`);
});

test('every shop from a photo is on the map, and is not in OSM already', () => {
  const osm = area.places.filter((p) => !p.id.startsWith('photo/'));
  for (const [id, { name }] of Object.entries(overrides.places)) {
    expect(area.places.find((p) => p.id === id)?.name).toBe(name);
    expect(osm.some((p) => p.name === name)).toBe(false);
  }
});

test('places that a photo shows somewhere else are moved, and exist in our sources', () => {
  const moved = Object.entries(overrides.moved ?? {});
  expect(moved.length).toBeGreaterThan(0);
  const before = buildArea(load(), { ...overrides, moved: {} }, heights, mix);
  for (const [id, { at }] of moved) {
    expect(area.places.find((p) => p.id === id)?.at).toEqual(at);
    expect(before.places.find((p) => p.id === id)?.at).not.toEqual(at);
  }
  expect(area.places.map((p) => p.id)).toEqual(before.places.map((p) => p.id));
});

test('Elite is on the map once', () => {
  expect(area.places.filter((p) => /elite|إيليت/i.test(p.name)).map((p) => p.id)).toEqual(['node/9652132261']);
});

test('ids are unique and nothing leaves the bounds', () => {
  for (const list of [area.buildings, area.streets, area.places]) {
    expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
  }
  const { minX, maxX, minZ, maxZ } = area.bounds;
  const points: Pt[] = [
    ...area.buildings.flatMap((b) => b.outer), ...area.streets.flatMap((s) => s.line), ...area.sea.flat(),
    ...tramTracks(area).flat(), ...area.trees, ...area.places.map((p) => p.at),
  ];
  expect(points.filter(([x, z]) => x < minX || x > maxX || z < minZ || z > maxZ)).toEqual([]);
});

/** Whether two shapes can touch at all, going by their bounding boxes with this much room around the second one. */
function mayTouch(a: readonly Pt[], b: readonly Pt[], room = 0): boolean {
  return [0, 1].every((k) => {
    const [p, q] = [a.map((c) => c[k]!), b.map((c) => c[k]!)];
    return Math.min(...p) <= Math.max(...q) + room && Math.max(...p) >= Math.min(...q) - room;
  });
}

test('filler stays off everything real, checked every meter', () => {
  expect(filler.length).toBeGreaterThan(20);
  const solid = [...real, ...traced, ...area.greens, ...area.squares].map((p) => p.outer).concat(area.sea);
  const bad: string[] = [];
  for (const b of filler) {
    const [o, u, , v] = b.outer as [Pt, Pt, Pt, Pt];
    const steps = 20;
    // Shapes too far away to touch this building are skipped, which keeps the result the same.
    const nearSolid = solid.filter((r) => mayTouch(b.outer, r));
    const nearFiller = filler.filter((f) => f !== b && mayTouch(b.outer, f.outer));
    const nearStreets = area.streets.filter((s) => mayTouch(b.outer, s.line, s.width / 2));
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; j <= steps; j++) {
        const p: Pt = [
          o[0] + ((u[0] - o[0]) * i + (v[0] - o[0]) * j) / steps,
          o[1] + ((u[1] - o[1]) * i + (v[1] - o[1]) * j) / steps,
        ];
        const edge = i === 0 || j === 0 || i === steps || j === steps;
        if (!edge && nearSolid.some((r) => inRing(p, r))) bad.push(`${b.id} on a real shape`);
        if (!edge && nearFiller.some((f) => inRing(p, f.outer))) bad.push(`${b.id} on other filler`);
        if (nearStreets.some((s) => distToLine(p, s.line) < s.width / 2)) bad.push(`${b.id} on a street`);
        if (distToTram(p, area) < 2.5) bad.push(`${b.id} on the tram`);
      }
    }
  }
  expect([...new Set(bad)]).toEqual([]);
});

test('OSM buildings and generated ones with their own front are the same with and without Google outlines', () => {
  const before = buildArea(load(), overrides, heights);
  const kept = (b: { id: string }) => !b.id.startsWith('gob/') && (!b.id.startsWith('gen/') || pinned.has(b.id));
  expect(pinned.size).toBeGreaterThan(30);
  expect(area.buildings.filter(kept)).toHaveLength(real.length + pinned.size);
  const sorted = (list: typeof area.buildings) => list.filter(kept).toSorted((a, b) => (a.id < b.id ? -1 : 1));
  expect(sorted(area.buildings)).toEqual(sorted(before.buildings));
});

test('Google outlines stay off everything real, checked every meter', () => {
  expect(traced.length).toBeGreaterThan(300);
  const others = [...area.buildings, ...area.greens, ...area.squares].map((p) => p.outer).concat(area.sea);
  const bad = new Set<string>();
  for (const b of traced) {
    const near = others.filter((r) => r !== b.outer && mayTouch(b.outer, r));
    const streets = area.streets.filter((s) => mayTouch(b.outer, s.line, s.width / 2));
    const border = [...b.outer, b.outer[0]!];
    const [xs, zs] = [b.outer.map((p) => p[0]), b.outer.map((p) => p[1])];
    const points: Pt[] = [...b.outer];
    for (let x = Math.min(...xs); x < Math.max(...xs); x++) {
      for (let z = Math.min(...zs); z < Math.max(...zs); z++) if (inRing([x, z], b.outer)) points.push([x, z]);
    }
    for (const p of points) {
      if (near.some((r) => inRing(p, r) && distToLine(p, [...r, r[0]!]) > 0.03)) bad.add(`${b.id} on another shape`);
      if (streets.some((s) => distToLine(p, s.line) < s.width / 2)) bad.add(`${b.id} on a street`);
      if (distToTram(p, area) < 2.5) bad.add(`${b.id} on the tram`);
    }
    for (const s of streets) if (s.line.some((p) => inRing(p, b.outer) && distToLine(p, border) > 0.03)) bad.add(`${b.id} on a street`);
  }
  expect([...bad]).toEqual([]);
});

test('real outlines stand on the university campus, generated ones do not', () => {
  const campus = load().features.find((f) => f.id === 'way/28826289')!;
  if (campus.geometry.type !== 'Polygon') throw new Error('The campus is not an area');
  const ring = campus.geometry.coordinates[0]!.map((p) => project(p));
  const on = (list: typeof area.buildings) => list.filter((b) => inRing(ringCentroid(b.outer), ring)).length;
  expect(on(traced)).toBeGreaterThan(20);
  expect(on(filler)).toBe(0);
});

test('Google outlines are left out when small, large, unseen or taken, and cut back at a street', () => {
  // About 20 m wide and 22 m deep, in the middle of the map.
  const at = (x: number, z: number): [number, number] => [29.9 + x * 0.0001, 31.2 + z * 0.0001];
  const box = (size: number): [number, number][] => [at(0, 0), at(size, 0), at(size, size), at(0, size)];
  const one = (size: number) => ({ source: 'test', outlines: [{ id: 'a', confidence: 0.9, ring: box(size) }] });
  const empty = { bounds: { minX: -500, maxX: 500, minZ: -500, maxZ: 500 }, rings: [] as Pt[][], corridors: [] as { line: Pt[]; halfWidth: number }[], points: [], sea: [], coast: [] };
  const [house] = placeOutlines(one(2), empty, () => 3).placed;
  expect(house).toMatchObject({ id: 'gob/a', floors: 3 });
  expect(placeOutlines(one(0.3), empty, () => 3).dropped.small).toBe(1);
  expect(placeOutlines(one(5), empty, () => 3).dropped.large).toBe(1);
  expect(placeOutlines(one(2), empty, () => null).dropped.unseen).toBe(1);
  expect(placeOutlines(one(2), { ...empty, rings: [house!.outer] }, () => 3).dropped.taken).toBe(1);
  const x = Math.min(...house!.outer.map((p) => p[0]));
  const corridors = [{ line: [[x, -400], [x, 400]] as Pt[], halfWidth: 4 }];
  const [cut] = placeOutlines(one(2), { ...empty, corridors }, () => 3).placed;
  expect(Math.min(...cut!.outer.map((p) => p[0])) - x).toBeCloseTo(4, 1);
});

test('spawn is clear and faces the sea', () => {
  const { at, headingDeg } = area.spawn;
  for (const b of area.buildings) {
    expect(inRing(at, b.outer)).toBe(false);
    expect(distToLine(at, [...b.outer, b.outer[0]!])).toBeGreaterThan(2);
  }
  const rad = (headingDeg * Math.PI) / 180;
  const ahead = Array.from({ length: 300 }, (_, m): Pt => [at[0] + Math.sin(rad) * m, at[1] - Math.cos(rad) * m]);
  expect(ahead.some((p) => area.sea.some((s) => inRing(p, s)))).toBe(true);
});

test('trees stand on land, off streets and out of buildings', () => {
  expect(area.trees.length).toBeGreaterThan(20);
  for (const t of area.trees) {
    expect([...area.sea, ...area.buildings.map((b) => b.outer)].some((r) => inRing(t, r))).toBe(false);
    expect(area.streets.some((s) => distToLine(t, s.line) < s.width / 2)).toBe(false);
  }
});

test('the campus and the school have trees, away from walls and from the gate', () => {
  const yards = [...GROUNDS.values()].filter((g) => g.kind === 'yard').map((g) => g.outer);
  const there = area.trees.filter((t) => yards.some((y) => inRing(t, y)));
  expect(there.length).toBeGreaterThan(60);
  for (const t of there) {
    expect(area.buildings.every((b) => distToLine(t, [...b.outer, b.outer[0]!]) > 2.9)).toBe(true);
    expect(Math.hypot(t[0] - GATE.at[0], t[1] - GATE.at[1])).toBeGreaterThan(13.9);
  }
});

test('an outline across the middle of a street is cut back to its edge', () => {
  const house: Pt[] = [[0, 0], [20, 0], [20, 20], [0, 20]];
  const street = { line: [[4, -30], [4, 30]] as Pt[], halfWidth: 3 };
  expect(ringArea(offRoads(house, [street]))).toBeCloseTo(13 * 20);
  expect(offRoads(house, [{ ...street, line: [[-4, -30], [-4, 30]] }])).toEqual(house);
});

test('every road in OSM is on the map, and an unknown road type stops the build', () => {
  const ids = new Set(area.streets.map((s) => s.id));
  for (const id of ['way/24163307', 'way/25382709', 'way/26725455', 'way/42282248']) expect(ids.has(id), id).toBe(true);
  const road = { type: 'Feature' as const, id: 'way/1', properties: { highway: 'motorway' }, geometry: { type: 'LineString' as const, coordinates: [[0, 0], [1, 1]] } };
  expect(() => checkRoads([road])).toThrow('way/1 (motorway)');
});

test('no road runs through a building', () => {
  for (const s of area.streets.filter((r) => r.kind !== 'foot')) {
    for (const p of s.line) expect(area.buildings.some((b) => inRing(p, b.outer) && distToLine(p, [...b.outer, b.outer[0]!]) > 0.5), s.id).toBe(false);
  }
});
