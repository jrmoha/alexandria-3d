import { Euler, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { arrowTransform } from './pose.ts';

test.each([0, 1, -2.2, 3])('the arrow points where the camera looks, yaw %s', (yaw) => {
  const look = new Vector3(0, 0, -1).applyEuler(new Euler(0, yaw, 0, 'YXZ'));
  const degrees = Number(/rotate\((.+)\)/.exec(arrowTransform({ x: 1, z: 2, yaw }))![1]);
  // The arrow is drawn pointing up (0, -1). SVG turns clockwise for positive angles.
  const rad = (degrees * Math.PI) / 180;
  expect(Math.sin(rad)).toBeCloseTo(look.x, 2);
  expect(-Math.cos(rad)).toBeCloseTo(look.z, 2);
});

test('the arrow sits at the player', () => {
  expect(arrowTransform({ x: -39.49, z: 78.5, yaw: 0 })).toContain('translate(-39.5 78.5)');
});
