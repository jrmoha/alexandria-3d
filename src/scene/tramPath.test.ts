import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing, insideAny, type Pt } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { betweenTracks, curved, ONE_BED, TRACK_SLACK, tramTracks } from '../shared/tram.ts';
import { sidewalks } from './sidewalks.ts';
import { stripGeometry } from './geometry/flat.ts';
import { bedOf, createTimetable, createTrack, distanceAlong, offsetLine, pointAt, STATION_WAIT } from './tramPath.ts';

const line: Pt[] = [[0, 0], [100, 0], [100, 50]];
const track = createTrack(line);

test('points and distances along the track agree', () => {
  expect(track.length).toBe(150);
  expect(pointAt(track, 120)).toEqual([100, 20]);
  expect(pointAt(track, 999)).toEqual([100, 50]);
  expect(distanceAlong(track, [103, 20])).toBeCloseTo(120);
});

test('the tram moves smoothly and waits at the station', () => {
  const { period, positionAt } = createTimetable(10, 100, 140);
  const dt = 1 / 60;
  let atStation = 0;
  let speed = 0;
  for (let t = dt; t < period * 2; t += dt) {
    const v = (positionAt(t) - positionAt(t - dt)) / dt;
    expect(Math.abs(v)).toBeLessThan(7.1);
    expect(Math.abs(v - speed)).toBeLessThan(0.05);
    speed = v;
    if (positionAt(t) === 100) atStation += dt;
  }
  expect(atStation).toBeCloseTo(STATION_WAIT * 4, 0);
  expect(positionAt(period + 3)).toBeCloseTo(positionAt(3));
});

test('the real track has a station on it', () => {
  const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
  const stop = area.places.filter((p) => p.kind === 'tram_stop');
  expect(Math.min(...stop.map((s) => distToLine(s.at, area.tram!.line)))).toBeLessThan(6);
});

test('rails keep their distance from the middle', () => {
  for (const p of offsetLine([[0, 0], [50, 0], [100, 0]], 0.7)) expect(p[1]).toBeCloseTo(0.7);
});

test('the beds face up, carry their rails, and never lie on each other', () => {
  const { tram } = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
  const tracks = [tram!.line, tram!.second!].map(curved);
  const beds = tracks.map((middle, i) => bedOf(middle, tracks[1 - i], 1.3, ONE_BED));
  const rings = beds.map(({ left, right, at }) => at.slice(1).map((_, i): Pt[] => [left[i]!, left[i + 1]!, right[i + 1]!, right[i]!]));
  const on = rings.map((list) => insideAny(list));
  let shared = 0;
  for (const [i, middle] of tracks.entries()) {
    for (const by of [0.78, -0.78]) {
      const rail = createTrack(offsetLine(middle, by));
      for (let d = 0.5; d < rail.length - 0.5; d += 0.5) expect(on[i]!(pointAt(rail, d))).toBe(true);
    }
    const { min, max } = Math;
    for (const ring of rings[i]!) for (let x = min(...ring.map((p) => p[0])); x < max(...ring.map((p) => p[0])); x += 0.1) {
      for (let z = min(...ring.map((p) => p[1])); z < max(...ring.map((p) => p[1])); z += 0.1) if (inRing([x, z], ring) && on[1 - i]!([x, z])) shared += 0.01;
    }
    const position = stripGeometry([beds[i]!]).getAttribute('position');
    const at = (k: number): Pt => [position.getX(k), position.getZ(k)];
    for (let k = 0; k < position.count; k += 3) {
      const [a, b, c] = [at(k), at(k + 1), at(k + 2)];
      expect((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1])).toBeGreaterThan(0);
    }
  }
  // Square meters, counted once from each bed.
  expect(shared).toBeLessThan(0.2);
});

test('rails bend in curves, close to the line in OSM', () => {
  const { tram } = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
  for (const osm of [tram!.line, tram!.second!]) {
    const rails = curved(osm);
    expect([rails[0], rails.at(-1)]).toEqual([osm[0], osm.at(-1)]);
    const way = createTrack(rails);
    for (let d = 0; d <= way.length; d += 0.25) expect(distToLine(pointAt(way, d), osm)).toBeLessThan(TRACK_SLACK);
    for (const p of osm) expect(distToLine(p, rails)).toBeLessThan(TRACK_SLACK);
    const turns = rails.slice(1, -1).map((p, i) => {
      const [a, b] = [rails[i]!, rails[i + 2]!];
      const turn = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0]);
      return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * (180 / Math.PI);
    });
    expect(Math.max(...turns)).toBeLessThan(2);
  }
});

test('two tracks side by side share one bed without a gap', () => {
  const { tram } = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
  const tracks = [tram!.line, tram!.second!].map(curved);
  const on = insideAny(tracks.flatMap((middle, i) => {
    const { left, right, at } = bedOf(middle, tracks[1 - i], 1.3, ONE_BED);
    return at.slice(1).map((_, k): Pt[] => [left[k]!, left[k + 1]!, right[k + 1]!, right[k]!]);
  }));
  const [one, two] = tracks.map((t) => createTrack(t)) as [ReturnType<typeof createTrack>, ReturnType<typeof createTrack>];
  let [bare, all] = [0, 0];
  for (let d = 5; d < one.length - 5; d += 0.5) {
    const [a, b] = [pointAt(one, d), pointAt(two, distanceAlong(two, pointAt(one, d)))];
    for (let t = 0; t <= 1; t += 0.02, all++) if (!on([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])) bare++;
  }
  expect(bare / all).toBeLessThan(0.002);
});

test('no sidewalk or curb lies between two tracks', () => {
  const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
  const pieces = tramTracks(area).flatMap((of) => of.slice(1).map((b, i) => ({ of, a: of[i]!, b })));
  const [one, two] = tramTracks(area).map(createTrack) as [ReturnType<typeof createTrack>, ReturnType<typeof createTrack>];
  const a = pointAt(one, 100);
  const b = pointAt(two, distanceAlong(two, a));
  expect(betweenTracks([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], pieces)).toBe(true);
  expect(betweenTracks([a[0] * 1.5 - b[0] / 2, a[1] * 1.5 - b[1] / 2], pieces)).toBe(false);
  const { curbs, slabs } = sidewalks(area);
  const spots = [...curbs.map(({ at }): Pt => [at[0], at[2]]), ...slabs.flatMap(({ near, far }) => [...near, ...far])];
  expect(spots.filter((p) => betweenTracks(p, pieces))).toEqual([]);
});
