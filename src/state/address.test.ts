import { expect, test } from 'vitest';
import { readAddress } from './address.ts';

test('the hour is read from the address, and wrong ones are ignored', () => {
  expect(readAddress('?hour=22').hour).toBe(22);
  expect(readAddress('?view=station&hour=6.5').hour).toBe(6.5);
  expect(readAddress('?hour=0').hour).toBe(0);
  for (const search of [undefined, '', '?hour=', '?hour=25', '?hour=-1', '?hour=noon']) expect(readAddress(search).hour).toBeNull();
});

test('still is off unless the address asks for it', () => {
  expect(readAddress('?still').still).toBe(true);
  expect(readAddress('?hour=22').still).toBe(false);
});
