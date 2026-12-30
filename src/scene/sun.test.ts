import { Vector3 } from 'three';
import { expect, test } from 'vitest';
import { formatHour } from '../state/clock.ts';
import { skyAt, snapToShadowPixel } from './sun.ts';

test('the sun rises in the east, peaks in the south and sets in the west', () => {
  expect(skyAt(7).direction.x).toBeGreaterThan(0.9);
  expect(skyAt(12).direction.y).toBeGreaterThan(0.8);
  expect(skyAt(12).direction.z).toBeGreaterThan(0.4);
  expect(skyAt(17).direction.x).toBeLessThan(-0.9);
});

test('night is dark and lights are on, and midnight matches 24:00', () => {
  expect(skyAt(12).night).toBe(0);
  expect(skyAt(22).night).toBe(1);
  expect(skyAt(22).sky.b).toBeLessThan(0.1);
  expect(skyAt(0).direction.distanceTo(skyAt(24).direction)).toBeLessThan(1e-9);
});

test('stars wait until the sky is dark', () => {
  for (const hour of [6, 10, 18]) expect(skyAt(hour).stars).toBe(0);
  for (const hour of [20, 22, 4]) expect(skyAt(hour).stars).toBe(1);
});

test('the light never jumps while it is visible', () => {
  for (let h = 0; h < 24; h += 0.05) {
    const [a, b] = [skyAt(h), skyAt(h + 0.05)];
    expect(Math.abs(a.intensity - b.intensity)).toBeLessThan(0.25);
    if (a.direction.distanceTo(b.direction) > 0.1) expect(Math.max(a.intensity, b.intensity)).toBeLessThan(0.05);
    expect(b.direction.y).toBeGreaterThanOrEqual(0);
  }
});

test('shadow box moves in whole pixels', () => {
  const { direction } = skyAt(9);
  const a = snapToShadowPixel(new Vector3(10, 0, 20), direction, 0.07);
  const b = snapToShadowPixel(new Vector3(10.4, 0, 20.3), direction, 0.07);
  const right = new Vector3(0, 1, 0).cross(direction).normalize();
  const pixels = b.sub(a).dot(right) / 0.07;
  expect(Math.abs(pixels - Math.round(pixels))).toBeLessThan(1e-6);
  expect(a.distanceTo(new Vector3(10, 0, 20))).toBeLessThan(0.07);
});

test('formatHour', () => {
  expect([0, 9.25, 23.75, 24].map(formatHour)).toEqual(['00:00', '09:15', '23:45', '00:00']);
});
