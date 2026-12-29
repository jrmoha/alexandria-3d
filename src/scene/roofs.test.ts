import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { inRing, ringCentroid } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { roofMap, TALLEST } from './roofs.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
const map = roofMap(area);
const heightAt = (x: number, z: number) =>
  (map.data[Math.floor((z - map.minZ) / 3) * map.width + Math.floor((x - map.minX) / 3)]! / 255) * TALLEST;

test('every building fits under the highest value', () => {
  expect(Math.max(...area.buildings.map((b) => b.height))).toBeLessThanOrEqual(TALLEST);
});

test('the middle of a large building has its height', () => {
  const large = area.buildings.filter((b) => {
    const [x, z] = ringCentroid(b.outer);
    return b.holes.length === 0 && [[0, 0], [-6, 0], [6, 0], [0, -6], [0, 6]].every(([dx = 0, dz = 0]) => inRing([x + dx, z + dz], b.outer));
  });
  expect(large.length).toBeGreaterThan(50);
  const right = large.filter((b) => Math.abs(heightAt(...ringCentroid(b.outer)) - b.height) < 0.3);
  // A few buildings stand inside the outline of a taller one.
  expect(right.length / large.length).toBeGreaterThan(0.95);
});

test('the square and the edges are open', () => {
  expect(heightAt(...area.spawn.at)).toBe(0);
  for (let i = 0; i < map.width; i++) expect(map.data[i]! + map.data[(map.depth - 1) * map.width + i]!).toBe(0);
  for (let j = 0; j < map.depth; j++) expect(map.data[j * map.width]! + map.data[(j + 1) * map.width - 1]!).toBe(0);
});
