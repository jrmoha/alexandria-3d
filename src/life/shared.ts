import type { Pt } from '../shared/geometry.ts';
import { FEATURES } from '../shared/features.ts';
import type { Area } from '../shared/schema.ts';
import { lampPositions } from '../scene/lampPositions.ts';
import { parkedCars, type Placed } from './traffic.ts';

/** Where the tram cars are. Written every frame, so it is not React state. */
export const tramNow: { cars: Pt[]; moving: boolean } = { cars: [[1e6, 1e6], [1e6, 1e6]], moving: false };

const cache = new WeakMap<Area, Placed[]>();
/** The same parked cars for drawing and for collisions. */
export function parkedIn(area: Area): Placed[] {
  const known = cache.get(area) ?? (FEATURES.cars ? parkedCars(area, lampPositions(area)) : []);
  cache.set(area, known);
  return known;
}
