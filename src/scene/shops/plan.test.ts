import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { facadesSchema } from '../../shared/facades.ts';
import { distToLine, insideAny } from '../../shared/geometry.ts';
import { areaSchema } from '../../shared/schema.ts';
import { dress } from '../dress.ts';
import { shopSigns } from '../labels.ts';
import { mayHaveAwning, ROOMS, SHOP_KINDS, shopKind } from './kinds.ts';
import { entrancesOf, type Shop, shopfronts } from './plan.ts';
import { REAL_SHOPS } from './real.ts';

const read = (name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, 'utf8')) as unknown;
const area = areaSchema.parse(read('raml'));
const dressed = dress(area.buildings, facadesSchema.parse(read('facades')).facades);
const signs = shopSigns({ places: area.places, buildings: dressed.map((d) => d.building) });
const { shops, boxes, tall } = shopfronts(dressed, signs, area.places);
const boards = signs.filter((s) => s.kind === 'shop');
const isShop = (s: Shop) => (ROOMS as readonly string[]).includes(s.kind);

test('every opening faces open air', () => {
  expect(shops.length).toBeGreaterThan(500);
  const inBuilding = insideAny(dressed.map((d) => d.building.outer));
  const blocked = shops.filter(({ at, turn }) => inBuilding([at[0] + Math.sin(turn) * 0.5, at[2] + Math.cos(turn) * 0.5]));
  expect(blocked).toEqual([]);
});

test("no front is cut by a landmark's entrance", () => {
  const entrances = dressed.flatMap((d) => entrancesOf(d.building));
  expect(entrances.length).toBeGreaterThanOrEqual(3);
  const cut = shops.filter((s) => entrances.some((e) => distToLine([s.at[0], s.at[2]], e.line) < e.half + s.size[0] / 2 - 0.1));
  expect(cut).toEqual([]);
});

test('every board has its own front, of the right type', () => {
  let found = 0;
  for (const board of boards) {
    const own = shops.filter((s) => s.turn === board.turn && Math.hypot(s.at[0] - board.at[0], s.at[2] - board.at[2]) < 0.3);
    if (own.length) found++;
    for (const s of own) expect(s.kind).toBe(shopKind(area.places.find((p) => p.id === board.id)!));
  }
  expect(found / boards.length).toBeGreaterThan(0.93);
});

test('places are not mistaken for shops', () => {
  expect(shopKind({ kind: 'place_of_worship', name: 'مسجد الرحمن' })).toBe('mosque');
  expect(shopKind({ kind: 'hotel', name: 'x' })).toBe('hotel');
  expect(shopKind({ kind: 'travel_agency', name: 'x' })).toBe('office');
});

test('made-up shops stay near real ones', () => {
  const far = shops.filter((s) => isShop(s) && !boards.some((b) => Math.hypot(b.at[0] - s.at[0], b.at[2] - s.at[2]) < 32));
  expect(far).toEqual([]);
});

test('fronts have different widths, some are tall, and every kind is used', () => {
  const widths = new Set(shops.filter(isShop).map((s) => Math.round(s.size[0])));
  expect(widths.size).toBeGreaterThan(4);
  expect(tall.size).toBeGreaterThan(10);
  expect(boxes.length).toBeGreaterThan(400);
  expect(SHOP_KINDS.filter((k) => !shops.some((s) => s.kind === k))).toEqual([]);
});

test('shops known from photos exist on the map and get their own look', () => {
  for (const [id, real] of REAL_SHOPS) {
    // Lettering on landmarks is not placed by shopSigns.
    if (id.startsWith('sign/')) continue;
    const board = boards.find((b) => b.id === id);
    expect(board, id).toBeDefined();
    const own = shops.filter((s) => s.turn === board!.turn && Math.hypot(s.at[0] - board!.at[0], s.at[2] - board!.at[2]) < 0.3);
    if (own[0]?.kind === 'mosque') continue;
    expect(own.map((s) => s.color), id).toEqual(real.tall ? [real.clad ?? real.board, real.clad ?? real.board] : [real.clad ?? real.board]);
  }
});

test('awnings hang on shops only', () => {
  const place = (kind: string) => ({ id: 'x', kind, name: 'x' });
  expect(['clothes', 'bakery'].map((k) => mayHaveAwning(place(k)))).toEqual([true, true]);
  expect(['place_of_worship', 'bank', 'hotel', 'cinema'].map((k) => mayHaveAwning(place(k)))).toEqual([false, false, false, false]);
});
