import { addaDoors } from './eastPlace.ts';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { distToLine, inRing, type Pt } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { distToTram } from '../shared/tram.ts';
import { assignSlots, MAX_LABELS, nearestLabels, SIGN_REACH, shopSigns, stationSign, streetLabels } from './labels.ts';

const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
const signs = shopSigns(area);
const streets = streetLabels(area);
const rings = area.buildings.map((b) => b.outer);

test('almost every shop gets a sign within reach, on a wall, facing open air', () => {
  const shops = area.places.filter((p) => !['square', 'tram_stop', 'artwork', 'attraction', 'bus_station'].includes(p.kind));
  expect(signs.length / shops.length).toBeGreaterThan(0.95);
  for (const s of signs) {
    const at: Pt = [s.at[0], s.at[2]];
    const place = shops.find((p) => p.id === s.id)!;
    expect(Math.hypot(at[0] - place.at[0], at[1] - place.at[1])).toBeLessThan(SIGN_REACH + 1.1);
    if (s.kind === 'blade') {
      expect(rings.some((r) => inRing(at, r))).toBe(false);
      expect(s.at[1]).toBeGreaterThan(3.5);
      continue;
    }
    expect(Math.min(...rings.map((r) => distToLine(at, [...r, r[0]!])))).toBeLessThan(0.15);
    const ahead = (d: number): Pt => [at[0] + Math.sin(s.turn) * d, at[1] + Math.cos(s.turn) * d];
    expect(rings.some((r) => inRing(ahead(0.5), r))).toBe(false);
    expect(rings.some((r) => inRing(ahead(-0.3), r))).toBe(true);
  }
});

test('signs on the same wall do not overlap', () => {
  const clash = signs.flatMap((a, i) => signs.slice(i + 1).filter((b) =>
    a.turn === b.turn && a.kind === 'shop' && b.kind === 'shop' && Math.abs(a.at[1] - b.at[1]) < 0.7 &&
    Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) < (a.maxWidth + b.maxWidth) / 2,
  ));
  expect(clash).toEqual([]);
});

test('street names lie on their street and are never upside down', () => {
  const named = new Set(area.streets.flatMap((s) => (s.name ? [s.name] : [])));
  const shown = new Set(streets.map((l) => l.name));
  expect([...named].filter((n) => shown.has(n)).length / named.size).toBeGreaterThan(0.85);
  for (const l of streets) {
    expect(Math.abs(l.turn)).toBeLessThanOrEqual(Math.PI / 2 + 1e-9);
    const own = area.streets.filter((s) => s.name === l.name);
    if (own.length) expect(Math.min(...own.map((s) => distToLine([l.at[0], l.at[2]], s.line)))).toBeLessThan(0.05);
  }
});

test('the limit holds everywhere, and slots are reused', () => {
  const all = [...signs, ...streets];
  expect(new Set(all.map((l) => l.id)).size).toBe(all.length);
  let slots: (string | null)[] = Array.from({ length: MAX_LABELS }, () => null);
  for (let x = -250; x <= 250; x += 25) {
    const wanted = nearestLabels(all, [x, 0]);
    expect(wanted.length).toBe(MAX_LABELS);
    const next = assignSlots(slots, wanted);
    expect(new Set(next)).toEqual(new Set(wanted));
    next.forEach((id, i) => {
      if (slots.includes(id) && id !== null) expect(slots[i]).toBe(id);
    });
    slots = next;
  }
});

test('the station board stands clear of streets and buildings', () => {
  const sign = stationSign(area)!;
  expect(sign.name).toBe('محطة الرمل');
  expect(rings.some((r) => inRing(sign.at, r))).toBe(false);
  expect(distToTram(sign.at, area)).toBeGreaterThan(2);
});

test('the bicycle shop is on the corner, with Bonbon beside it, as in the photo', () => {
  const at = (id: string) => signs.find((s) => s.id === id)!;
  const [bicycles, bonbon] = [at('photo/okaila'), at('node/9345182247')];
  expect([bicycles.kind, bonbon.kind]).toEqual(['shop', 'shop']);
  expect(bicycles.at[2]).toBeLessThan(bonbon.at[2]);
  expect(Math.hypot(bicycles.at[0] - bonbon.at[0], bicycles.at[2] - bonbon.at[2])).toBeLessThan(9);
});

test('the shops by the station stand in the order of the photos, all facing the square', () => {
  const ids = ['node/9663860002', 'photo/awida', 'photo/halabi', 'node/9379262474', 'node/9663860006', 'photo/london', 'node/9663859999', 'photo/omda'];
  const row = ids.map((id) => signs.find((s) => s.id === id)!);
  expect(row.map((s) => s.kind)).toEqual(ids.map(() => 'shop'));
  // The street runs from south-west to north-east.
  const along = row.map((s) => s.at[0] - s.at[2]);
  expect(along).toEqual(along.toSorted((a, b) => a - b));
  for (const s of row) expect(Math.sin(s.turn) + Math.cos(s.turn)).toBeLessThan(-1);
});

test('shops from Overture take only free fronts, and move no other sign', () => {
  const before = shopSigns({ places: area.places.filter((p) => !p.id.startsWith('ovt/')), buildings: area.buildings });
  const after = shopSigns(area);
  expect(after.filter((s) => !s.id.startsWith('ovt/'))).toEqual(before);
  const added = after.filter((s) => s.id.startsWith('ovt/'));
  expect(added.length).toBeGreaterThan(70);
  expect(added.filter((s) => s.kind !== 'shop')).toEqual([]);
  const doors = addaDoors(area);
  expect(doors).toHaveLength(2);
  expect(added.filter((s) => doors.some((d) => Math.hypot(s.at[0] - d[0], s.at[2] - d[1]) < s.maxWidth / 2 + 2))).toEqual([]);
});
