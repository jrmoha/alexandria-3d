import { type Facades, facadeOf } from '../shared/facades.ts';
import type { Area } from '../shared/schema.ts';
import type { Dressed } from './geometry/buildings.ts';
import { rounded } from './walls.ts';

/** Every building with its front, and with round corners where the photos show them. */
export function dress(buildings: Area['buildings'], facades: Facades): Dressed[] {
  return buildings.map((building) => {
    const facade = facadeOf(building, facades);
    return { facade, building: facade.corner ? rounded(building, facade.corner) : building };
  });
}
