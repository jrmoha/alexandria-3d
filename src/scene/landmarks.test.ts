import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { facadesSchema } from '../shared/facades.ts';
import { distToLine, inRing, type Pt, ringArea } from '../shared/geometry.ts';
import { areaSchema } from '../shared/schema.ts';
import { distToTram } from '../shared/tram.ts';
import { dress } from './dress.ts';
import { shopSigns } from './labels.ts';
import { landmarkDetails, landmarkSigns } from './landmarks.ts';

const read = (name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, 'utf8')) as unknown;
const area = areaSchema.parse(read('raml'));
const dressed = dress(area.buildings, facadesSchema.parse(read('facades')).facades);

test('the stepped tower keeps its outline and its full height', () => {
  const real = area.buildings.find((b) => b.id === 'way/1284300574')!;
  const blocks = dressed.filter((d) => d.building.id === real.id).map((d) => d.building);
  expect(blocks).toHaveLength(2);
  expect(blocks.reduce((sum, b) => sum + ringArea(b.outer), 0)).toBeCloseTo(ringArea(real.outer), 3);
  expect(Math.max(...blocks.map((b) => b.height))).toBe(real.height);
});

test('Omar Effendi and its neighbor have a low row of shops toward the tram, inside the real outline', () => {
  for (const [id, high] of [['way/263558577', 8], ['way/263558576', 4]] as const) {
    const real = area.buildings.find((b) => b.id === id)!;
    const [low, tall] = dressed.filter((d) => d.building.id === id).map((d) => d.building);
    expect([low!.height, tall!.height]).toEqual([high, real.height]);
    expect(ringArea(low!.outer) + ringArea(tall!.outer)).toBeCloseTo(ringArea(real.outer), 3);
    const near = (outer: Pt[]) => Math.min(...outer.map((p) => distToTram(p, area)));
    expect(near(low!.outer)).toBeLessThan(near(tall!.outer));
  }
});

test('no shop sign covers the letters of Omar Effendi', () => {
  const letters = landmarkSigns(area).find((s) => s.id === 'sign/omar-effendi')!;
  const others = shopSigns({ places: area.places, buildings: dressed.map((d) => d.building) });
  const close = others.filter((s) => Math.abs(s.turn - letters.turn) < 0.01 && Math.hypot(s.at[0] - letters.at[0], s.at[2] - letters.at[2]) < (s.maxWidth + letters.maxWidth) / 2);
  expect(close.map((s) => s.name)).toEqual([]);
});

test('Alexa Tower is one front over two plots, with its name above the street', () => {
  const plots = ['gen/way/42316059/16/r/4', 'gen/way/42316059/17/r/2'].map((id) => area.buildings.find((b) => b.id === id)!);
  expect(plots.map((b) => b.height)).toEqual([36, 36]);
  const sign = landmarkSigns(area).find((s) => s.id === 'sign/alexa-tower')!;
  expect(sign.at[1]).toBeGreaterThan(6);
  const street = area.streets.filter((s) => s.name === 'شارع صفيه زغلول');
  expect(Math.min(...street.map((s) => distToLine([sign.at[0], sign.at[2]], s.line)))).toBeLessThan(12);
});

test('the Cecil has its name over the door, on the side toward the square', () => {
  const sign = landmarkSigns(area, 5.3).find((s) => s.id === 'sign/cecil');
  const { outer } = area.buildings.find((b) => b.id === 'way/110658142')!;
  expect(distToLine([sign!.at[0], sign!.at[2]], [...outer, outer[0]!])).toBeLessThan(0.2);
  const middle = outer.reduce((sum, p) => sum + p[0] / outer.length, 0);
  expect(sign!.at[0]).toBeGreaterThan(middle);
});

test('the Triomphe Hotel has its name over the tram street, in the building where OSM has it', () => {
  const sign = landmarkSigns(area).find((s) => s.id === 'sign/triomphe')!;
  const hotel = area.places.find((p) => p.id === 'node/5784657563')!;
  const { outer } = area.buildings.find((b) => b.id === 'way/1050646530')!;
  expect(inRing(hotel.at, outer)).toBe(true);
  expect(distToLine([sign.at[0], sign.at[2]], [...outer, outer[0]!])).toBeLessThan(0.4);
  expect(Math.cos(sign.turn)).toBeGreaterThan(0.8);
});

test('only known landmarks get extras, and nothing hangs where people walk', () => {
  const special = dressed.filter(({ building, facade }) => landmarkDetails(building, facade).boxes.length);
  expect(new Set(special.map((d) => d.building.id)).size).toBe(10);
  for (const { building, facade } of special) {
    const ring = [...building.outer, building.outer[0]!];
    const { boxes } = landmarkDetails(building, facade);
    const far = boxes.filter((b) => distToLine([b.at[0], b.at[2]], ring) > 0.6);
    expect(far.filter((b) => b.at[1] - b.size[1] / 2 < 2.4)).toEqual([]);
  }
});
