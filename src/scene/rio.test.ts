import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing, ringArea } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { RIO, RIO_PLACE, rioBuilding, rioFront } from './rioPlace.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));

test('Cinema Rio stands where OSM has it, with a round front on Al Horeya Road inside its plot', () => {
  const plot = area.buildings.find((b) => b.id === RIO)!;
  expect(inRing(area.places.find((p) => p.id === RIO_PLACE)!.at, plot.outer)).toBe(true);
  const round = rioBuilding(plot);
  expect(ringArea(round.outer)).toBeLessThan(ringArea(plot.outer));
  expect(ringArea(round.outer)).toBeGreaterThan(ringArea(plot.outer) * 0.9);
  for (const p of round.outer) expect(inRing(p, plot.outer) || distToLine(p, [...plot.outer, plot.outer[0]!]) < 0.01).toBe(true);
  const road = area.streets.find((s) => s.name === 'طريق الحرية')!;
  expect(distToLine(rioFront(plot).at, road.line)).toBeLessThan(12);
});
