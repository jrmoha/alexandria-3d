import type { Area } from '../shared/schema.ts';
import { rounded, type Wall, wallsOf } from './walls.ts';

type Building = Area['buildings'][number];

export const METROPOLE = 'way/559460421';
/** The radius of its round corners, as in data/facades.json. */
export const METROPOLE_CORNER = 3.5;
/** Bays on Saad Zaghloul Street, counted from the corner at the junction. Trianon has the first three. */
export const ARCHES = [3, 4, 5] as const;
/** Meters: how wide the box over the hotel's entrance is. It starts at the frame of the last arched window. */
export const ENTRANCE = 6.6;

/** The two long walls at the junction, and the middle one of the three that make its round corner. */
export function metropoleWalls(buildings: readonly Building[]): { saad: Wall; safia: Wall; corner: Wall; round: Wall[] } | null {
  const building = buildings.find((b) => b.id === METROPOLE);
  if (!building) return null;
  const walls = wallsOf(rounded(building, METROPOLE_CORNER), []);
  const toward = (x: number, z: number, list: Wall[]) => list.reduce((best, w) => (w.normal[0] * x + w.normal[1] * z > best.normal[0] * x + best.normal[1] * z ? w : best));
  const long = walls.filter((w) => w.length > 20);
  const round = walls.filter((w) => w.length < 6 && w.normal[0] > 0.7);
  return { saad: toward(1, 1, long), safia: toward(1, -1, long), corner: toward(1, 0, round), round };
}
/** Whether this wall of the hotel is part of its round corner at the junction. */
export const isCorner = (wall: Wall) => wall.length < 6 && wall.normal[0] > 0.7;
