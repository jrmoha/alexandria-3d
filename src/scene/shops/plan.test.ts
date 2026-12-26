import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { facadesSchema } from '../../shared/facades.ts';
import { inRing } from '../../shared/geometry.ts';
import { areaSchema } from '../../shared/schema.ts';
import { dress } from '../dress.ts';
import { shopSigns } from '../labels.ts';
import { SHOP_KINDS, shopKind, shopWindows } from './plan.ts';

const read = (name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, 'utf8')) as unknown;
const area = areaSchema.parse(read('raml'));
const dressed = dress(area.buildings, facadesSchema.parse(read('facades')).facades);
const signs = shopSigns(area);
const shops = shopWindows(dressed, signs, area.places);

test('every shop window faces open air', () => {
  expect(shops.length).toBeGreaterThan(500);
  const blocked = shops.filter(({ at, turn }) =>
    dressed.some((d) => inRing([at[0] + Math.sin(turn) * 0.5, at[2] + Math.cos(turn) * 0.5], d.building.outer)));
  expect(blocked).toEqual([]);
});

test('a shop with a board shows what OSM says it sells, and is never closed', () => {
  const boards = signs.filter((s) => s.kind === 'shop');
  let found = 0;
  for (const board of boards) {
    const own = shops.filter((s) => s.turn === board.turn && Math.hypot(s.at[0] - board.at[0], s.at[2] - board.at[2]) < board.maxWidth / 2);
    const kind = shopKind(area.places.find((p) => p.id === board.id)!.kind);
    for (const s of own) expect(s.kind).toBe(kind);
    if (own.length) found++;
  }
  expect(found / boards.length).toBeGreaterThan(0.8);
  expect(shopKind('pharmacy')).toBe('pharmacy');
  expect(shopKind('travel_agency')).toBe('office');
});

test('every kind of window is used', () => {
  expect(new Set(shops.map((s) => s.kind)).size).toBe(SHOP_KINDS.length);
});
