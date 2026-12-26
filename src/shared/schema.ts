import { z } from 'zod';

const pt = z.tuple([z.number(), z.number()]);
const ring = z.array(pt).min(3);
const line = z.array(pt).min(2);
const id = z.string().min(1);
const name = z.string().min(1).optional();
const polygon = z.strictObject({ id, outer: ring, holes: z.array(ring) });

/** The data contract from HANDOFF.md section 3. Rings don't repeat their first point. */
export const areaSchema = z.strictObject({
  version: z.literal(1),
  bounds: z.strictObject({ minX: z.number(), maxX: z.number(), minZ: z.number(), maxZ: z.number() }),
  spawn: z.strictObject({ at: pt, headingDeg: z.number().min(0).lt(360) }),
  buildings: z.array(
    z.strictObject({
      id,
      outer: ring,
      holes: z.array(ring),
      height: z.number().positive(),
      heightSource: z.enum(['tag', 'levels', 'override', 'satellite', 'generated']),
      color: z.int().min(0).max(0xffffff),
      name,
    }),
  ),
  streets: z.array(
    z.strictObject({ id, line, width: z.number().positive(), kind: z.enum(['major', 'minor', 'foot']), name }),
  ),
  greens: z.array(polygon),
  squares: z.array(polygon),
  sea: z.array(ring),
  tram: z.strictObject({ line, second: line.nullable() }).nullable(),
  trees: z.array(pt),
  places: z.array(z.strictObject({ id, at: pt, name: z.string().min(1), kind: z.string().min(1) })),
});

export type Area = z.infer<typeof areaSchema>;
