import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { type Wall, wallsOf } from './walls.ts';

type Building = Area['buildings'][number];

export const METRO = 'way/301228009';
/** How far the cinema's own front goes along the street from the corner, in meters. Plain shops follow. */
export const FRONT = 17;
/** The lit canopy: its underside, its top, and how far it reaches over the sidewalk. */
export const CANOPY = { low: 3.7, high: 6.2, out: 2.4 } as const;

const DARWISH = 'سيد درويش';
/** Half the size of the statue's base. */
export const BASE = { half: 1.5, high: 1.1 } as const;
/** It turns its back to the opera house. */
export const DARWISH_TURN = 0.42;

/** The two walls that meet at the corner: the front on Safeya Zaghloul Street, and the short one around the corner. */
export function metroCorner(building: Building): { corner: Pt; front: Wall; side: Wall } {
  const walls = wallsOf(building, []);
  const front = walls.reduce((best, w) => (w.normal[1] - w.normal[0] + w.length / 100 > best.normal[1] - best.normal[0] + best.length / 100 ? w : best));
  const corner: Pt = [front.a[0] + front.dir[0] * front.length, front.a[1] + front.dir[1] * front.length];
  const side = walls.find((w) => Math.hypot(w.a[0] - corner[0], w.a[1] - corner[1]) < 0.1)!;
  return { corner, front, side };
}

/** Where OSM puts the statue of Sayed Darwish. */
export const darwishAt = (area: Area): Pt | null => area.places.find((p) => p.kind === 'artwork' && p.name === DARWISH)?.at ?? null;

export function darwishOutline(area: Area): Pt[][] {
  const at = darwishAt(area);
  if (!at) return [];
  const [c, s, h] = [Math.cos(DARWISH_TURN), Math.sin(DARWISH_TURN), BASE.half];
  return [([[-h, -h], [h, -h], [h, h], [-h, h]] as Pt[]).map(([x, z]): Pt => [at[0] + x * c + z * s, at[1] - x * s + z * c])];
}
