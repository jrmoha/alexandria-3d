import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { type Wall, wallsOf } from './walls.ts';

/** The Misr gas station on Safeya Zaghloul Street, and the generated plot behind it. */
export const FUEL = 'node/9648152018';
export const FUEL_PLOT = 'gen/way/42316059/23/r/77';
/** The island with the pumps, and the price sign: middle along the wall, distance from it, and half sizes. */
export const ISLAND = { x: 1.2, z: 4.3, half: [2, 0.5] } as const;
export const PRICES = { x: -5.2, z: 2.6, half: [0.25, 0.5] } as const;

/** The wall with the shop, to the south-east. In the photo the street goes away from the viewer, on the right. */
export function fuelFront(area: Pick<Area, 'buildings'>) {
  const building = area.buildings.find((b) => b.id === FUEL_PLOT);
  if (!building) return null;
  const wall: Wall = wallsOf(building, []).reduce((best, w) => (w.normal[0] + w.normal[1] > best.normal[0] + best.normal[1] ? w : best));
  const at: Pt = [wall.a[0] + (wall.dir[0] * wall.length) / 2, wall.a[1] + (wall.dir[1] * wall.length) / 2];
  const [c, s] = [Math.cos(wall.turn), Math.sin(wall.turn)];
  return { at, turn: wall.turn, length: wall.length, spot: (x: number, z: number): Pt => [at[0] + c * x + s * z, at[1] - s * x + c * z] };
}

export function fuelOutlines(area: Area): Pt[][] {
  const front = fuelFront(area);
  if (!front) return [];
  return [ISLAND, PRICES].map(({ x, z, half: [w, d] }) => [front.spot(x - w, z - d), front.spot(x + w, z - d), front.spot(x + w, z + d), front.spot(x - w, z + d)]);
}
