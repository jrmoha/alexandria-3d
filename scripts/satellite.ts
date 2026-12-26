import { z } from 'zod';
import { inRing, type Pt } from '../src/shared/geometry.ts';
import type { Bounds } from '../src/shared/projection.ts';

export const heightMapSchema = z.strictObject({
  source: z.string(),
  step: z.number().positive(),
  cols: z.int().positive(),
  rows: z.int().positive(),
  decimeters: z.array(z.int().min(0)),
});
export type HeightMap = z.infer<typeof heightMapSchema>;

/**
 * Satellite meters per real floor, from the buildings here whose floors are known.
 * Includes the satellite's own error, so it is not the true height of a floor.
 * See docs/decisions/003-real-facades.md.
 */
const METERS_PER_FLOOR = 5;
const FEWEST_CELLS = 3;

/** Floors seen from space, or null where the map shows too little. */
export function satelliteFloors(map: HeightMap, bounds: Bounds, ring: readonly Pt[]): number | null {
  const seen = map.decimeters.filter((d, i) => d > 0 && inRing([
    bounds.minX + ((i % map.cols) + 0.5) * map.step, bounds.minZ + (Math.floor(i / map.cols) + 0.5) * map.step,
  ], ring)).toSorted((a, b) => a - b);
  if (seen.length < FEWEST_CELLS) return null;
  return Math.max(1, Math.round(seen[Math.floor(seen.length / 2)]! / 10 / METERS_PER_FLOOR));
}
