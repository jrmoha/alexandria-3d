import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { facadeOf, facadesSchema } from './facades.ts';
import { areaSchema } from './schema.ts';

const read = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const { facades } = facadesSchema.parse(read('public/data/facades.json'));
const { buildings } = areaSchema.parse(read('public/data/raml.json'));

test('every described building is on the map, and the published copy is current', () => {
  const ids = new Set(buildings.map((b) => b.id));
  expect(Object.keys(facades).filter((id) => !ids.has(id))).toEqual([]);
  expect(facadesSchema.parse(read('data/facades.json')).facades).toEqual(facades);
});

test('buildings without photos get a typical front that never changes', () => {
  const all = buildings.map((b) => facadeOf(b, facades));
  expect(all.filter((f) => f.source === 'photo')).toHaveLength(Object.keys(facades).length);
  expect(buildings.map((b) => facadeOf(b, facades))).toEqual(all);
});

test('photographed floors are tall enough for the shop signs, so no balcony covers one', () => {
  const low = buildings.filter((b) => b.height / (facades[b.id]?.floors ?? 1) < 3.9);
  expect(low.map((b) => b.id)).toEqual([]);
});
