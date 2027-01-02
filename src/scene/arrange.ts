import type { Facades } from '../shared/facades.ts';
import type { Area } from '../shared/schema.ts';
import { AMIR_PLACE } from './amirPlace.ts';
import { METRO } from './cinemaPlace.ts';
import { dress } from './dress.ts';
import { FUEL } from './fuelPlace.ts';
import type { Dressed } from './geometry/buildings.ts';
import { type Label, shopSigns } from './labels.ts';
import { landmarkSigns, OMAR_SIGN, TRIANON_SIDE } from './landmarks.ts';
import { FACULTY_PLACE } from './medicinePlace.ts';
import { OPERA } from './operaPlace.ts';
import { RIO_PLACE } from './rioPlace.ts';
import { type Shopfronts, shopfronts } from './shops/plan.ts';
import { EZABY, SANTOS_PLACE } from './strandPlace.ts';
import { type StreetPlaces, streetPlaces } from './streetPlaces.ts';
import { BOOKS, FOUL, terminalSigns, withoutHall } from './terminal.ts';
import { withoutVaults, worshipSigns } from './worshipPlace.ts';

export type Arranged = { dressed: Dressed[]; signs: Label[]; fronts: Shopfronts; objects: StreetPlaces };
const done = new WeakMap<Area, Arranged>();

/** Everything that depends on where the signs go. The scene and the player share one result per map. */
export function arrange(area: Area, facades: Facades): Arranged {
  const known = done.get(area);
  if (known) return known;
  const dressed = withoutHall(withoutVaults(dress(area.buildings, facades)));
  const boards = [...shopSigns({ places: area.places.filter((p) => p.id !== BOOKS && p.id !== FOUL && p.id !== METRO && p.id !== OPERA && p.id !== FUEL && p.id !== RIO_PLACE && p.id !== AMIR_PLACE && p.id !== FACULTY_PLACE && p.id !== SANTOS_PLACE), buildings: dressed.map((d) => d.building), plain: new Set(dressed.filter((d) => d.facade.ground !== 'shops').map((d) => d.building.id)) }), ...worshipSigns(area), ...terminalSigns(area), ...landmarkSigns(area, facades['way/110658142']?.bay)];
  const objects = streetPlaces(area, boards);
  const arranged = { dressed, signs: [...boards, ...objects.stops], fronts: shopfronts(dressed, boards, [...area.places, OMAR_SIGN, TRIANON_SIDE, EZABY]), objects };
  done.set(area, arranged);
  return arranged;
}
