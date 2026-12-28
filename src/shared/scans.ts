import { z } from 'zod';
import list from '../../data/scans.json' with { type: 'json' };

const spot = z.tuple([z.number(), z.number(), z.number()]);

const scanSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** The file in public/scans/. */
  file: z.string().regex(/^[a-z0-9-]+\.spz$/),
  /** The same real points in the scan and on the map, in meters. Not all on one line. */
  pairs: z.array(z.strictObject({ scan: spot, map: spot })).min(4),
  /** Walls the scan replaces. A wall is its index in the building's outer ring in raml.json. */
  hides: z.array(z.strictObject({ building: z.string(), walls: z.array(z.int().nonnegative()).min(1) })),
  /** Time of day it was filmed. */
  hour: z.number().min(0).max(24),
});

/** data/scans.json: Mostafa's own scans of real fronts. See docs/decisions/007-scan-pilot.md. */
export const scansSchema = z.array(scanSchema).refine((all) => new Set(all.map((s) => s.id)).size === all.length, 'Two scans have the same id');
export type Scan = z.infer<typeof scanSchema>;

/** The scan named in the address with ?scan=, or null when there is none or nobody knows it. */
export function scanNamed(id: string | null, scans: unknown = list): Scan | null {
  if (!id) return null;
  return scansSchema.parse(scans).find((s) => s.id === id) ?? null;
}
