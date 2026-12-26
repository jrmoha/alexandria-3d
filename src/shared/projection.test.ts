import { expect, test } from 'vitest';
import { BOUNDS, project } from './projection.ts';

test('origin is 0,0', () => {
  expect(project([29.8998, 31.2003])).toEqual([0, 0]);
});

test('east is +x and north is -z', () => {
  const [x, z] = project([29.9008, 31.2013]);
  expect(x).toBeCloseTo(95.2, 0);
  expect(z).toBeCloseTo(-111.3, 0);
});

test('matches the great-circle distance across the area', () => {
  const a = [29.897, 31.198] as const;
  const b = [29.9025, 31.2025] as const;
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b[1] - a[1]) * rad) / 2) ** 2 +
    Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(((b[0] - a[0]) * rad) / 2) ** 2;
  const haversine = 2 * 6_371_000 * Math.asin(Math.sqrt(h));
  const [ax, az] = project(a);
  const [bx, bz] = project(b);
  expect(Math.abs(Math.hypot(bx - ax, bz - az) - haversine)).toBeLessThan(2);
});

test('bounds are about 1070 x 720 m', () => {
  expect(BOUNDS.maxX - BOUNDS.minX).toBeCloseTo(1066.4, 0);
  expect(BOUNDS.maxZ - BOUNDS.minZ).toBeCloseTo(723.6, 0);
});
