import { expect, test } from 'vitest';
import { SHOTS, viewNamed, VIEWS } from './views.ts';

test('17 views give 28 pictures with different names, 10 of them at night and one at sunset', () => {
  expect(Object.keys(VIEWS)).toHaveLength(17);
  expect(new Set(SHOTS.map((s) => s.file)).size).toBe(28);
  expect(SHOTS.filter((s) => s.hour === 22)).toHaveLength(10);
  expect(SHOTS.filter((s) => s.hour === 18).map((s) => s.file)).toEqual(['corniche-dusk']);
});

test('unknown names give no view', () => {
  expect(viewNamed('station')).toBe(VIEWS.station);
  for (const name of [null, '', 'top', 'toString']) expect(viewNamed(name)).toBeNull();
});
