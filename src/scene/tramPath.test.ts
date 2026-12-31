import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing, insideAny, type Pt } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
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
  const tracks = [tram!.line, tram!.second!];
  const beds = tracks.map((middle, i) => bedOf(middle, tracks[1 - i], 1.3));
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
