import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { lampPositions } from './lampPositions.ts';
import { streetLabels } from './labels.ts';
import { createRoads, manholes, overlaps, roadPaint } from './pavement.ts';
import { streetOutlines } from './streetPlaces.ts';
import { mast, mastLights } from './trafficLights.ts';
import { MASTS, onCrossing } from './trianonPlace.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));

test('every post stands off the road and out of the walls, and you walk around it', () => {
  const { onRoad } = createRoads(area);
  const solid = streetOutlines({ kiosks: [], ads: [], tables: [], pots: [], bins: [], stops: [] });
  expect(MASTS.length).toBe(3);
  for (const { at } of MASTS) {
    expect(onRoad(at, null, 0.3)).toBe(false);
    expect(area.buildings.filter((b) => inRing(at, b.outer) || distToLine(at, [...b.outer, b.outer[0]!]) < 0.6)).toEqual([]);
    expect(lampPositions(area).filter((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < 1)).toEqual([]);
    expect(solid.some((ring) => inRing(at, ring))).toBe(true);
  }
});

test('the lights hang over the road, high enough, and stay cheap', () => {
  const { onRoad } = createRoads(area);
  let corners = 0;
  for (const m of MASTS) {
    const end = (m.arm - 0.5) * m.side;
    expect(onRoad([m.at[0] + Math.cos(m.turn) * end, m.at[1] - Math.sin(m.turn) * end], null)).toBe(true);
    const parts = [...mast(m), ...mastLights(m)];
    for (const g of parts) {
      g.computeBoundingBox();
      if (g.boundingBox!.max.x > 1 || g.boundingBox!.min.x < -1) expect(g.boundingBox!.min.y).toBeGreaterThan(4.4);
      corners += g.getAttribute('position').count;
    }
  }
  expect(corners / 3).toBeLessThan(8000);
});

test('one manhole cover lies on the added crossing', () => {
  expect(manholes(area).filter(onCrossing).length).toBe(1);
});

test('red bands and the yellow box are only at this junction, and lie on nothing else', () => {
  const paint = roadPaint(area, streetLabels(area));
  const extra = paint.filter((p) => p.color);
  expect(extra.length).toBeGreaterThan(40);
  expect(extra.filter((p) => Math.hypot(p.at[0] - 86, p.at[1] + 56) > 20)).toEqual([]);
  const white = paint.filter((p) => !p.color);
  expect(extra.filter((p) => white.some((w) => overlaps(p, w)))).toEqual([]);
  // Five crossings, with one band less than stripes in each.
  const stripes = white.filter((p) => p.length === 2.8 && Math.hypot(p.at[0] - 86, p.at[1] + 56) < 19);
  expect(extra.length - 6).toBe(stripes.length - 5);
});
