import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import type { Dressed } from './geometry/buildings.ts';
import type { Label } from './labels.ts';
import { type Wall, wallsOf } from './walls.ts';

export const SYNAGOGUE = 'way/29975351';
export const CATHEDRAL = 'way/29975362';

type Place = {
  /** A point near the middle of the entrance wall. */
  front: Pt;
  /** The steps: half their width, and how far they reach out from the wall. */
  steps: { half: number; out: number };
  /** The name board: how far along the wall from its middle, and how far out. */
  board: Pt;
};
/**
 * The cathedral's entrance side is known: the night photo of it was taken 13 m from this wall.
 * The synagogue's is an estimate: the far end of the hall faces east, and the photos show
 * open ground in front of the entrance, so it is the western wall.
 */
const PLACES: ReadonlyMap<string, Place> = new Map([
  [SYNAGOGUE, { front: [57.2, 134.5], steps: { half: 6.2, out: 4.8 }, board: [9.5, 4] }],
  [CATHEDRAL, { front: [-44.3, 228.8], steps: { half: 10.8, out: 3.1 }, board: [11.4, 3.7] }],
]);
export const hasOwnShape = (id: string) => PLACES.has(id);

const middleOf = ({ a, dir, length }: Wall): Pt => [a[0] + (dir[0] * length) / 2, a[1] + (dir[1] * length) / 2];

/** The entrance wall of each building, and a way to place things in front of it. */
export function worshipFronts(area: Pick<Area, 'buildings'>) {
  return [...PLACES].flatMap(([id, place]) => {
    const building = area.buildings.find((b) => b.id === id);
    if (!building) return [];
    const gap = (w: Wall) => Math.hypot(middleOf(w)[0] - place.front[0], middleOf(w)[1] - place.front[1]);
    const wall = wallsOf(building, []).toSorted((a, b) => gap(a) - gap(b))[0]!;
    const at = middleOf(wall);
    const [c, s] = [Math.cos(wall.turn), Math.sin(wall.turn)];
    const spot = (along: number, out: number): Pt => [at[0] + c * along + s * out, at[1] - s * along + c * out];
    return [{ id, place, building, wall, at, spot }];
  });
}

/** The steps, so the player walks around them. */
export const worshipOutlines = (area: Area): Pt[][] =>
  worshipFronts(area).map(({ place: { steps: { half, out } }, spot }) =>
    [spot(-half, 0), spot(half, 0), spot(half, out), spot(-half, out)]);

/** A board on two posts beside the entrance, because the real walls have no shop sign. */
export const worshipSigns = (area: Area): Label[] =>
  worshipFronts(area).flatMap(({ id, place: { board }, wall, spot }) => {
    const place = area.places.find((p) => p.id === id);
    const [x, z] = spot(...board);
    return place ? [{ id, name: place.name, kind: 'shop' as const, at: [x, 2.1, z] as Label['at'], turn: wall.turn, size: 0.46, maxWidth: 3.6 }] : [];
  });

/** The cathedral is a vault, so it isn't drawn as a block with windows. */
export const withoutVaults = (dressed: Dressed[]) => dressed.filter((d) => d.building.id !== CATHEDRAL);
