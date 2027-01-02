import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { facadesSchema } from '../../shared/facades.ts';
import { distToLine } from '../../shared/geometry.ts';
import { areaSchema } from '../../shared/schema.ts';
import { dress } from '../dress.ts';
import { estimateWidth, placeOf, plates, shopSigns, signColors } from '../labels.ts';
import { landmarkSigns, TRIANON_SIDE } from '../landmarks.ts';
import { METROPOLE } from '../metropolePlace.ts';
import { wallsOf } from '../walls.ts';
import { shopfronts } from './plan.ts';
import { REAL_SHOPS } from './real.ts';

const read = (name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, 'utf8')) as unknown;
const area = areaSchema.parse(read('raml'));
const dressed = dress(area.buildings, facadesSchema.parse(read('facades')).facades);
const signs = shopSigns({ places: area.places, buildings: dressed.map((d) => d.building) });
const TRIANON = 'node/6591808485';

test('Trianon has its name on three plates, and every other shop keeps one sign', () => {
  const all = plates(signs);
  expect(all.length).toBe(signs.length + 2);
  const own = all.filter((s) => placeOf(s.id) === TRIANON);
  expect(own.map((s) => s.name)).toEqual(['Trianon', 'Trianon', 'Trianon']);
  expect(new Set(all.map((s) => s.id)).size).toBe(all.length);
  for (const s of own) {
    expect(estimateWidth(s.name, s.size)).toBeLessThan(s.maxWidth + 0.6);
    expect(signColors(s.id)).toEqual([REAL_SHOPS.get(TRIANON)!.board, REAL_SHOPS.get(TRIANON)!.text]);
  }
});

test('the front of street photo 5 is on Saad Zaghloul Street, and the second one around the corner', () => {
  const near = (name: string, [x, , z]: readonly [number, number, number]) => Math.min(...area.streets.filter((s) => s.name === name).map((s) => distToLine([x, z], s.line)));
  const [SAAD, SAFIA] = ['شارع سعد زغلول', 'شارع صفيه زغلول'];
  const first = signs.find((s) => s.id === TRIANON)!;
  const second = landmarkSigns(area).find((s) => s.id === 'sign/trianon')!;
  expect(near(SAAD, first.at)).toBeLessThan(near(SAFIA, first.at));
  expect(near(SAFIA, second.at)).toBeLessThan(near(SAAD, second.at));
  // Both end before the round corner.
  for (const s of [first, second]) {
    const walls = dressed.filter((d) => d.building.id === METROPOLE).flatMap((d) => wallsOf(d.building, []));
    const along = walls.filter((w) => w.turn === s.turn).map((w) => [(s.at[0] - w.a[0]) * w.dir[0] + (s.at[2] - w.a[1]) * w.dir[1], w.length] as const);
    expect(along.length).toBe(1);
    const [[at, length]] = along as [readonly [number, number]];
    expect(at - s.maxWidth / 2).toBeGreaterThan(0);
    expect(at + s.maxWidth / 2).toBeLessThan(length);
  }
});

test('it has a door between two windows, and few triangles', () => {
  const sign = signs.find((s) => s.id === TRIANON)!;
  const { shops, boxes } = shopfronts(dressed, signs, area.places);
  const close = (at: readonly number[]) => Math.hypot(at[0]! - sign.at[0], at[2]! - sign.at[2]) < sign.maxWidth / 2 + 0.3;
  const own = shops.filter((s) => s.turn === sign.turn && close(s.at));
  expect(own.filter((s) => !s.part).length).toBe(1);
  expect(own.filter((s) => s.part).length).toBe(2);
  expect(boxes.filter((b) => b.turn === sign.turn && close(b.at)).length * 12).toBeLessThan(4000);
});

test('both sides of Trianon have the same lights at night', () => {
  const second = landmarkSigns(area).find((s) => s.id === 'sign/trianon')!;
  const both = [...signs, second];
  const { shops } = shopfronts(dressed, both, [...area.places, TRIANON_SIDE]);
  const seeds = [signs.find((s) => s.id === TRIANON)!, second].map((sign) =>
    shops.filter((s) => !s.part && s.kind === 'cafe' && s.turn === sign.turn && Math.hypot(s.at[0] - sign.at[0], s.at[2] - sign.at[2]) < sign.maxWidth / 2).map((s) => s.seed));
  expect(seeds.map((s) => s.length)).toEqual([1, 1]);
  expect(seeds[0]).toEqual(seeds[1]);
});
