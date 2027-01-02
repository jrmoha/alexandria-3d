import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { lampPositions } from './lampPositions.ts';
import { streetLabels } from './labels.ts';
import { createRoads, manholes, overlaps, roadPaint } from './pavement.ts';
import { streetOutlines } from './streetPlaces.ts';
import { mast, mastLights } from './trafficLights.ts';
import { MASTS, onCrossing, sideCrossing } from './trianonPlace.ts';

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

test('the crossing over Al Iskandar Al Akbar Street is right beside the yellow box, on the road, and there once', () => {
  const { onRoad } = createRoads(area);
  const stripes = sideCrossing(2.8);
  const paint = roadPaint(area, streetLabels(area));
  const box = paint.filter((p) => p.color && p.length > 8);
  expect(box).toHaveLength(6);
  for (const { at, dir } of stripes) for (const d of [-1.4, 1.4]) expect(onRoad([at[0] + dir[0] * d, at[1] + dir[1] * d], null)).toBe(true);
  // One side of the box runs along it.
  expect(box.some((side) => stripes.every(({ at, dir }) => {
    const gap = (at[0] - side.at[0]) * dir[0] + (at[1] - side.at[1]) * dir[1] - 1.4;
    return gap > 0.1 && gap < 1;
  }))).toBe(true);
  // The one from the general rule, about 13 m farther out, is gone.
  expect(paint.filter((p) => p.length === 2.8 && Math.hypot(p.at[0] - 95.9, p.at[1] + 66.6) < 6)).toEqual([]);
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
