import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, type Pt } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { createTimetable, createTrack, distanceAlong, offsetLine, pointAt, STATION_WAIT } from './tramPath.ts';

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
