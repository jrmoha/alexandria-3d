import { expect, test } from 'vitest';
import { heightOfFloors, storeys } from './storeys.ts';

test('floors survive the trip through a height', () => {
  for (let floors = 1; floors <= 20; floors++) expect(storeys(heightOfFloors(floors)).floors).toBe(floors);
});
