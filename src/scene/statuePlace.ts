import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';

const NAME = 'تمثال سعد زغلول';
export const STEPS = [9, 8.1, 7.2, 6.3, 5.4, 4.5] as const;

/** Where OSM puts the Saad Zaghloul statue. */
export const statueAt = (area: Area): Pt | null => area.places.find((p) => p.kind === 'artwork' && p.name === NAME)?.at ?? null;

/** It faces the sea, which is north. The base is turned like the square around it. */
export const STATUE_TURN = Math.PI + 0.45;

/** The bottom step as an outline, so the player walks around it. */
export function statueOutline(area: Area): Pt[][] {
  const at = statueAt(area);
  if (!at) return [];
  const half = STEPS[0] / 2;
  const [c, s] = [Math.cos(STATUE_TURN), Math.sin(STATUE_TURN)];
  return [([[-half, -half], [half, -half], [half, half], [-half, half]] as Pt[]).map(([x, z]): Pt => [at[0] + x * c + z * s, at[1] - x * s + z * c])];
}
