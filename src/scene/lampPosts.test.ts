import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, type Pt } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { ARM, armsOf, LAMP_HEIGHT, lampCaster, lampPosts } from './lampPosts.ts';

test('the shape that casts a lamp\'s shadow is as big as the lamp, and simple enough for hundreds of them', () => {
  const shape = lampCaster();
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox!;
  expect(min.y).toBeCloseTo(0);
  expect(max.y).toBeGreaterThan(LAMP_HEIGHT + 0.4);
  expect(max.y).toBeLessThan(LAMP_HEIGHT + 0.8);
  expect(max.x).toBeGreaterThan(0.9);
  expect(shape.getAttribute('position').count / 3).toBeLessThanOrEqual(60);
});

test('from the Trianon junction inland, every lamp on Safia Zaghloul Street has one arm over that street, and all others have two', () => {
  const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
  const lines = area.streets.filter((s) => s.name === 'شارع صفيه زغلول').map((s) => s.line);
  const gap = (p: Pt) => Math.min(...lines.map((line) => distToLine(p, line)));
  const posts = lampPosts(area);
  // Half of the road and 0.6 m, which is where the general rule puts the lamps of this street.
  const along = posts.filter((p) => gap(p.at) < 5.65);
  const one = posts.filter((p) => p.arms === 1);
  expect(one.length).toBeGreaterThan(25);
  // The street runs from the sea in the north-west to the south-east, and the junction is at 86, -56.
  expect(along.filter((p) => p.at[0] > 90 && p.at[1] > -50)).toEqual(one);
  for (const p of one) expect(gap([p.at[0] + Math.cos(p.turn) * ARM, p.at[1] - Math.sin(p.turn) * ARM])).toBeLessThan(gap(p.at) - ARM * 0.9);
  // Photo 4 shows two arms toward the sea.
  expect(along.filter((p) => p.at[0] < 90 && p.at[1] < -50).length).toBeGreaterThan(3);
  expect(armsOf({ arms: 1 })).toEqual([1]);
  expect(lampCaster(1).getAttribute('position').count).toBeLessThan(lampCaster(2).getAttribute('position').count);
});
