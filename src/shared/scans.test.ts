import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { scanNamed, scansSchema } from './scans.ts';

const scans = scansSchema.parse(JSON.parse(readFileSync('data/scans.json', 'utf8')));

test('every scan has its file, and hides only walls that are on the map', () => {
  const { buildings } = JSON.parse(readFileSync('public/data/raml.json', 'utf8')) as { buildings: { id: string; outer: unknown[] }[] };
  for (const { file, hides } of scans) {
    expect(existsSync(`public/scans/${file}`)).toBe(true);
    for (const { building, walls } of hides) {
      const corners = buildings.find((b) => b.id === building)?.outer.length ?? 0;
      expect(Math.max(...walls)).toBeLessThan(corners);
    }
  }
});

test('a scan is only on when the address names one that exists', () => {
  expect(scanNamed('test')?.file).toBe('test.spz');
  expect(scanNamed(null)).toBeNull();
  expect(scanNamed('nowhere')).toBeNull();
});

test('bad scan data is refused', () => {
  const [good] = scans;
  expect(scansSchema.safeParse([{ ...good, pairs: good!.pairs.slice(0, 3) }]).success).toBe(false);
  expect(scansSchema.safeParse([{ ...good, file: '../secret.spz' }]).success).toBe(false);
  expect(scansSchema.safeParse([{ ...good, hour: 25 }]).success).toBe(false);
  expect(scansSchema.safeParse([good, good]).success).toBe(false);
});
