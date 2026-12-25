import { Euler, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { RUN, velocity, WALK } from './motion.ts';

test.each([0, 0.7, -2.5])('moves where the camera looks, yaw %s', (yaw) => {
  const look = new Vector3(0, 0, -1).applyEuler(new Euler(0, yaw, 0, 'YXZ'));
  const side = new Vector3(1, 0, 0).applyEuler(new Euler(0, yaw, 0, 'YXZ'));
  const [fx, fz] = velocity(new Set(['KeyW']), yaw);
  expect(fx).toBeCloseTo(look.x * WALK);
  expect(fz).toBeCloseTo(look.z * WALK);
  const [rx, rz] = velocity(new Set(['ArrowRight']), yaw);
  expect(rx).toBeCloseTo(side.x * WALK);
  expect(rz).toBeCloseTo(side.z * WALK);
});

test('diagonal running is not faster, and opposite keys cancel', () => {
  expect(Math.hypot(...velocity(new Set(['KeyW', 'KeyD', 'ShiftLeft']), 1))).toBeCloseTo(RUN);
  expect(velocity(new Set(['KeyW', 'KeyS']), 1)).toEqual([0, 0]);
});
