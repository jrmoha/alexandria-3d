import { expect, test } from 'vitest';
import { LAMP_HEIGHT, lampCaster } from './lampPosts.ts';

test('the shape that casts a lamp\'s shadow is as big as the lamp, and simple enough for hundreds of them', () => {
  const shape = lampCaster();
  shape.computeBoundingBox();
  const { min, max } = shape.boundingBox!;
  expect(min.y).toBeCloseTo(0);
  expect(max.y).toBeGreaterThan(LAMP_HEIGHT + 0.4);
  expect(max.y).toBeLessThan(LAMP_HEIGHT + 0.8);
  expect(max.x).toBeGreaterThan(0.9);
  expect(shape.getAttribute('position').count / 3).toBeLessThanOrEqual(60);
});
