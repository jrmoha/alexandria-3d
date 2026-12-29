import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { unproject } from '../src/shared/projection.ts';
import { areaSchema } from '../src/shared/schema.ts';
import { type Overture, overtureShops, signName, soundsOf } from './overture.ts';

const shop = (name: string, at: [number, number], more: Partial<Overture[number]> = {}): Overture[number] => ({
  id: name, name, kind: 'cafe', detail: 'cafe', confidence: 0.9, status: null, source: 'meta', license: 'CDLA-Permissive-2.0', at: unproject(at), ...more,
});
const names = (raw: Overture, known: Parameters<typeof overtureShops>[1] = [], barred = () => false) => overtureShops(raw, known, barred).map((p) => p.name);

test('a name sounds the same in Arabic and Latin letters', () => {
  expect(soundsOf('Fayrouz')).toEqual(soundsOf('فيروز'));
  expect(soundsOf('Transit Hostel')).toEqual(soundsOf('ترانزيت'));
});

test('a sign has one language, and no branch or city', () => {
  expect(signName('Saad Pharmacy صيدلية سعد')).toBe('Saad Pharmacy');
  expect(signName('محمصة مفيد فرع محطة الرمل')).toBe('محمصة مفيد');
  expect(signName('Mara Hostel Alexandria')).toBe('Mara Hostel');
  expect(signName('Bank Of Alexandria   بنك الإسكندرية')).toBe('Bank Of Alexandria');
});

test('shops the map already has always win', () => {
  const known = [{ id: 'node/1', name: 'فيروز', kind: 'restaurant', at: [0, 0] as [number, number] }];
  expect(names([shop('Fayrouz Restaurant', [60, 0])], known)).toEqual([]);
  expect(names([shop("McDonald's", [60, 0])], [{ ...known[0]!, name: 'ماكدونالدز' }])).toEqual([]);
  expect(names([shop('Fayrouz Restaurant', [400, 0])], known)).toEqual(['Fayrouz Restaurant']);
});

test('unsure, closed, piled up and wrong kinds of places stay out', () => {
  expect(names([shop('Lavo', [0, 0], { confidence: 0.6 })])).toEqual([]);
  expect(names([shop('Lavo', [0, 0], { status: 'permanently_closed' })])).toEqual([]);
  expect(names([shop('Lavo', [0, 0], { detail: 'dental_clinic' })])).toEqual([]);
  expect(names(['Lavo', 'Bono', 'Rikki'].map((n) => shop(n, [5, 5])))).toEqual([]);
  expect(names([shop('Lavo', [0, 0])], [], () => true)).toEqual([]);
});

test('the map has the Overture shops, and none of them twice', () => {
  const area = areaSchema.parse(JSON.parse(readFileSync('public/data/raml.json', 'utf8')));
  const added = area.places.filter((p) => p.id.startsWith('ovt/'));
  expect(added.length).toBeGreaterThan(70);
  const twice = added.filter((p) => area.places.some((o) => o !== p && o.name === p.name && Math.hypot(o.at[0] - p.at[0], o.at[1] - p.at[1]) < 150));
  expect(twice).toEqual([]);
});
