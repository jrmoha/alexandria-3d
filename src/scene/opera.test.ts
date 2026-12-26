import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { createCollider } from '../player/collision.ts';
import { facadeOf, facadesSchema } from '../shared/facades.ts';
import { distToLine, inRing, type Pt, ringArea } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { buildFront } from './kit/front.ts';
import { GATE, gateBlocks, gateFront, HALL_FRONT, hallBlocks, hallFront, nubarAt, openGate, operaOutlines, PASSAGE, passageBlock } from './operaPlace.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
const building = (id: string) => area.buildings.find((b) => b.id === id)!;

test('the opera hall keeps its outline, with a lower middle', () => {
  const hall = building(HALL_FRONT);
  const blocks = hallBlocks(hall);
  expect(blocks.reduce((sum, b) => sum + ringArea(b.outer), 0)).toBeCloseTo(ringArea(hall.outer), 3);
  expect(Math.max(...blocks.map((b) => b.height))).toBe(hall.height);
});

test('the arch follows the footpath in OSM, and the building stays on both sides of it', () => {
  const path = area.streets.find((s) => s.id === 'way/1050648009')!;
  expect(path.line).toEqual(PASSAGE);
  const gate = building(GATE);
  const [left, right] = gateBlocks(gate);
  const lost = ringArea(gate.outer) - ringArea(left!.outer) - ringArea(right!.outer);
  expect(lost / gateFront().length).toBeCloseTo(6.6, 0);
});

test('Nubar Pasha sits between the gate and the middle door', () => {
  const at = nubarAt(area)!;
  expect(area.buildings.some((b) => inRing(at, b.outer))).toBe(false);
  const front = hallFront(building(HALL_FRONT));
  expect(distToLine(at, [front.at, front.spot(0, 25)])).toBeLessThan(1);
});

test('you can walk from Al Horeya Road through the arch into the court, and not through the statue', () => {
  const { move } = createCollider({ ...area, buildings: openGate(area.buildings) }, operaOutlines(area));
  const gate = gateFront();
  const [from, to]: Pt[] = [gate.spot(0, 3), gate.spot(0, -gate.length - 3)] as [Pt, Pt];
  const end = move(from!, [to![0] - from![0], to![1] - from![1]]);
  expect(Math.hypot(end[0] - to![0], end[1] - to![1])).toBeLessThan(0.1);
  const statue = nubarAt(area)!;
  const stopped = move(end, [statue[0] - end[0], statue[1] - end[1]]);
  expect(Math.hypot(stopped[0] - statue[0], stopped[1] - statue[1])).toBeGreaterThan(1.5);
});

test('no balcony or window hangs in the passage', () => {
  const { facades } = facadesSchema.parse(JSON.parse(readFileSync('public/data/facades.json', 'utf8')));
  const gate = building(GATE);
  const passage = passageBlock(gate);
  const parts = gateBlocks(gate).flatMap((b) => buildFront(b, facadeOf(gate, facades), [passage]).parts);
  expect(parts.length).toBeGreaterThan(50);
  expect(parts.filter(({ at: [x, , z] }) => inRing([x, z], passage.outer))).toEqual([]);
});
