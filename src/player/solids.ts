import type { Facades } from '../shared/facades.ts';
import type { Area } from '../shared/schema.ts';
import { parkedIn } from '../life/shared.ts';
import { arrange } from '../scene/arrange.ts';
import { stationOutlines } from '../scene/station.ts';
import { streetOutlines } from '../scene/streetPlaces.ts';
import { darwishOutline } from '../scene/cinemaPlace.ts';
import { eastOutlines } from '../scene/eastPlace.ts';
import { medicineOutlines } from '../scene/medicinePlace.ts';
import { fuelOutlines } from '../scene/fuelPlace.ts';
import { operaOutlines, openGate } from '../scene/operaPlace.ts';
import { STRAND, strandBuilding } from '../scene/strandPlace.ts';
import { AMIR, amirBuilding, amirOutlines } from '../scene/amirPlace.ts';
import { RIO, rioBuilding, rioOutlines } from '../scene/rioPlace.ts';
import { statueOutline } from '../scene/statuePlace.ts';
import { HALL, terminalOutlines } from '../scene/terminal.ts';
import { worshipOutlines } from '../scene/worshipPlace.ts';
import { carOutline } from '../life/traffic.ts';
import { chamberOutlines } from '../scene/chamber.ts';

/** What the player can't walk through: buildings as they are drawn, and the outlines of other solid things. */
export function solidsOf(area: Area, facades: Facades) {
  const buildings = openGate(area.buildings.filter((b) => b.id !== HALL)).map((b) => (b.id === RIO ? rioBuilding(b) : b.id === AMIR ? amirBuilding(b) : b.id === STRAND ? strandBuilding(b) : b));
  const solids = [
    ...parkedIn(area).map(carOutline), ...statueOutline(area), ...darwishOutline(area), ...amirOutlines(area), ...chamberOutlines(area), ...rioOutlines(area), ...operaOutlines(area), ...fuelOutlines(area), ...eastOutlines(area), ...medicineOutlines(area), ...stationOutlines(area), ...worshipOutlines(area), ...terminalOutlines(area),
    ...streetOutlines(arrange(area, facades).objects),
  ];
  return { buildings, solids };
}
