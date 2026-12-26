import { readFileSync } from 'node:fs';
import { Euler, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { distToLine, inRing, type Pt, ringCentroid } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { MAP_PLACES } from '../state/map.ts';
import { createCollider } from './collision.ts';
import { createLanding, yawTo } from './landing.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
const collider = createCollider(area);
const land = createLanding(area, area.buildings.map((b) => b.outer), collider);
const outside = (p: Pt) => collider.isFree(p) && !area.buildings.some((b) => inRing(p, b.outer)) && !area.sea.some((s) => inRing(p, s));

test('every listed place can be stood on, as written', () => {
  for (const { en, at } of MAP_PLACES) expect(land(at), en).toEqual(at);
});

test('a click on any building or in the sea ends on a street', () => {
  const clicks = [...area.buildings.filter((_, i) => i % 9 === 0), ...area.sea.map((outer) => ({ outer }))].map((b) => ringCentroid(b.outer));
  for (const click of clicks) {
    const at = land(click);
    expect(at).not.toBeNull();
    expect(outside(at!)).toBe(true);
    expect(area.streets.some((s) => distToLine(at!, s.line) < s.width / 2 + 3)).toBe(true);
  }
});

test('nobody lands in a closed yard', () => {
  const wall = (a: Pt, b: Pt): Pt[] => [a, [b[0], a[1]], b, [a[0], b[1]]];
  const ring = [wall([-10, -10], [10, -9]), wall([-10, 9], [10, 10]), wall([-10, -9], [-9, 9]), wall([9, -9], [10, 9])];
  const yard = { ...area, buildings: [], sea: [], greens: [], squares: [], streets: [{ ...area.streets[0]!, width: 6, line: [[-50, 20], [50, 20]] as Pt[] }] };
  const pick = createLanding(yard, ring, createCollider(yard, ring));
  expect(pick([0, 0])![1]).toBeGreaterThan(15);
  expect(pick([0, 14])).toEqual([0, 14]);
});

test('yawTo looks at the point', () => {
  const look = new Vector3(0, 0, -1).applyEuler(new Euler(0, yawTo([1, 2], [4, -2]), 0, 'YXZ'));
  expect(look.x).toBeCloseTo(0.6);
  expect(look.z).toBeCloseTo(-0.8);
});
