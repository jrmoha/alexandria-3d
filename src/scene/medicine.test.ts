import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { createCollider } from '../player/collision.ts';
import { distToLine, inRing, type Pt } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { FACULTY, FACULTY_PLACE, GATE, medicineOutlines, STAIRS, stairsAt } from './medicinePlace.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
const faculty = area.buildings.find((b) => b.id === FACULTY)!;
const roads = area.streets.filter((s) => s.kind !== 'foot');
/** A place seen from the gate: meters to its right, and meters toward the square. */
const from = (x: number, z: number): Pt => {
  const [c, s] = [Math.cos(GATE.turn), Math.sin(GATE.turn)];
  return [GATE.at[0] + x * c + z * s, GATE.at[1] - x * s + z * c];
};

test('the gate stands across the campus road and looks at the square', () => {
  expect(area.places.some((p) => p.id === FACULTY_PLACE)).toBe(true);
  expect(distToLine(GATE.at, area.streets.find((s) => s.id === 'way/741844236')!.line)).toBeLessThan(0.1);
  const square = area.streets.find((s) => s.name === 'ميدان الخرطوم')!;
  expect(distToLine(from(0, 8), square.line)).toBeLessThan(distToLine(GATE.at, square.line));
});

test('you can walk in through the gate, but not through its pillars', () => {
  const { move } = createCollider(area, medicineOutlines(area));
  const step = (start: Pt, meters: number): Pt => {
    const [a, b] = [start, from(0, 0)];
    let at = a;
    const way: Pt = [from(0, -1)[0] - b[0], from(0, -1)[1] - b[1]];
    for (let i = 0; i < meters * 5; i++) at = move(at, [way[0] / 5, way[1] / 5]);
    return at;
  };
  const inside = step(from(0, 6), 11);
  expect(Math.hypot(inside[0] - from(0, -5)[0], inside[1] - from(0, -5)[1])).toBeLessThan(0.5);
  const stopped = step(from(3.3, 6), 11);
  expect(Math.hypot(stopped[0] - from(3.3, 6)[0], stopped[1] - from(3.3, 6)[1])).toBeLessThan(5);
});

test('nothing here stands on a road or inside a building', () => {
  for (const ring of medicineOutlines(area).slice(0, 4)) {
    for (const p of ring) {
      expect(roads.some((s) => distToLine(p, s.line) < s.width / 2)).toBe(false);
      expect(area.buildings.some((b) => inRing(p, b.outer))).toBe(false);
    }
  }
});

test('the stair tower leans on the main block and leaves room beside the road', () => {
  const at = stairsAt(area)!;
  expect(distToLine(at, [...faculty.outer, faculty.outer[0]!])).toBeCloseTo(STAIRS.out, 1);
  expect(inRing(at, faculty.outer)).toBe(false);
  for (const s of roads) expect(distToLine(at, s.line) - s.width / 2 - STAIRS.radius).toBeGreaterThan(1);
});
