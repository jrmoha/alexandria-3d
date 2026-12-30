import { expect, test } from 'vitest';
import { SHOTS, viewNamed, VIEWS } from './views.ts';

test('15 views give 19 pictures with different names, 4 of them at night', () => {
  expect(Object.keys(VIEWS)).toHaveLength(15);
  expect(new Set(SHOTS.map((s) => s.file)).size).toBe(19);
  expect(SHOTS.filter((s) => s.hour === 22)).toHaveLength(4);
});

test('unknown names give no view', () => {
  expect(viewNamed('station')).toBe(VIEWS.station);
  for (const name of [null, '', 'top', 'toString']) expect(viewNamed(name)).toBeNull();
});
