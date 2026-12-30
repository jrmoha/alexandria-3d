import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { facadesSchema } from '../shared/facades.ts';
import { distToLine, inRing } from '../shared/geometry.ts';
import { project } from '../shared/projection.ts';
import { areaSchema } from '../shared/schema.ts';
import { distToTram } from '../shared/tram.ts';
import { arrange } from './arrange.ts';
import { BOOKS, CLOCK, HALL, handAngles, PILLARS, terminalOutlines } from './terminal.ts';

const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const area = areaSchema.parse(read('public/data/raml.json'));
const roof = area.buildings.find((b) => b.id === HALL)!.outer;

test('the clock tower stands where OSM has the clock', () => {
  type Feature = { id?: string; geometry: { coordinates: [number, number] } };
  const clock = (read('data/raw/raml.geojson') as { features: Feature[] }).features.find((f) => f.id === 'node/9388509252')!;
  const [x, z] = project(clock.geometry.coordinates);
  expect(Math.hypot(x - CLOCK[0], z - CLOCK[1])).toBeLessThan(0.05);
});

test('the pillars hold the roof, and nothing stands on a road or in the way of the tram', () => {
  for (const p of PILLARS) {
    expect(inRing(p, roof)).toBe(true);
    expect(distToLine(p, [...roof, roof[0]!])).toBeGreaterThan(0.5);
  }
  for (const p of terminalOutlines(area).flat()) {
    expect(distToTram(p, area)).toBeGreaterThan(1.45);
    expect(area.streets.some((s) => s.kind !== 'foot' && distToLine(p, s.line) < s.width / 2)).toBe(false);
  }
});

test('the bookshop has one sign, on its own stand', () => {
  const { signs, dressed } = arrange(area, facadesSchema.parse(read('public/data/facades.json')).facades);
  const own = signs.filter((s) => s.id === BOOKS);
  expect(own).toHaveLength(1);
  const at = area.places.find((p) => p.id === BOOKS)!.at;
  expect(Math.hypot(own[0]!.at[0] - at[0], own[0]!.at[2] - at[1])).toBeLessThan(2);
  expect(dressed.some((d) => d.building.id === HALL)).toBe(false);
});

test("the station clock's hands show the time", () => {
  const degrees = (hour: number) => {
    const { hour: short, minute: long } = handAngles(hour);
    return [short, long].map((a) => Math.round((a * 180) / Math.PI));
  };
  expect(degrees(1)).toEqual([30, 0]);
  expect(degrees(10)).toEqual([300, 0]);
  expect(degrees(22)).toEqual([300, 0]);
  expect(degrees(13.5)).toEqual([45, 180]);
  expect(degrees(24)).toEqual([0, 0]);
});
