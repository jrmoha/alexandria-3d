import { expect, test } from 'vitest';
import { SHOTS, viewNamed, VIEWS } from './views.ts';

test('14 views give 18 pictures with different names, 4 of them at night', () => {
  expect(Object.keys(VIEWS)).toHaveLength(14);
  expect(new Set(SHOTS.map((s) => s.file)).size).toBe(18);
  expect(SHOTS.filter((s) => s.hour === 22)).toHaveLength(4);
});

test('unknown names give no view', () => {
  expect(viewNamed('station')).toBe(VIEWS.station);
  for (const name of [null, '', 'top', 'toString']) expect(viewNamed(name)).toBeNull();
});
