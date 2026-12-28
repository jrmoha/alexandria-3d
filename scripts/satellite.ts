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
export function satelliteFloors(map: HeightMap, bounds: Bounds, ring: readonly Pt[], fewest = FEWEST_CELLS): number | null {
  // Only the cells around the building, not the whole map.
  const cell = (value: number, start: number) => Math.floor((value - start) / map.step);
  const xs = ring.map((p) => cell(p[0], bounds.minX));
  const zs = ring.map((p) => cell(p[1], bounds.minZ));
  const seen: number[] = [];
  for (let row = Math.max(0, Math.min(...zs)); row <= Math.min(map.rows - 1, Math.max(...zs)); row++) {
    for (let col = Math.max(0, Math.min(...xs)); col <= Math.min(map.cols - 1, Math.max(...xs)); col++) {
      const height = map.decimeters[row * map.cols + col]!;
      if (height > 0 && inRing([bounds.minX + (col + 0.5) * map.step, bounds.minZ + (row + 0.5) * map.step], ring)) seen.push(height);
    }
  }
  seen.sort((m, n) => m - n);
  if (seen.length < fewest) return null;
  return Math.max(1, Math.round(seen[Math.floor(seen.length / 2)]! / 10 / METERS_PER_FLOOR));
}
