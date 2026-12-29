import { type Pt, ringCentroid } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { wallsOf } from './walls.ts';

type Building = Area['buildings'][number];

export const MUSEUM = 'way/110658139';
export const SOCIETE = 'way/1071216925';
export const ADDA = 'way/1071216938';
export const PARASKEVAS = 'way/1071216927';
export const SUEZ = 'way/1071216936';
export const SINIGALLIA = 'way/1020043473';
export const AVERINO = 'way/1071216926';
export const EAST = [MUSEUM, SOCIETE, ADDA, PARASKEVAS, SUEZ, SINIGALLIA, AVERINO] as const;

/** The column on Khartoum Square, a memorial without a name in OSM (`node/9349213310`). raml.json has no field for it. */
export const COLUMN: Pt = [753.05, -121.17];
export const COLUMN_HALF = 2.7;
export const PORTICO = { wide: 17, deep: 5 } as const;
export const PORCH = { wide: 11, deep: 3.4 } as const;
/** The wall along the street in front of the villa: its distance, and half the width of the gate. */
export const FENCE = { out: 22.6, gate: 2.6, half: 10.4 } as const;
export const TOWER = { radius: 3.4, inside: 3 } as const;
export const TURRET_HALF = 1.6;

/** The two entrances of the Adda Building, from the middle of its front. */
export const ADDA_DOORS = { x: [-13, 13], wide: 4.6 } as const;

export type Side = { at: Pt; turn: number; length: number };

/** The side of a building that looks a certain way, as [east, south]. Straight sides can have points in the middle. */
export function sideOf(building: Building, look: Pt): Side {
  const walls = wallsOf(building, []);
  const best = walls.reduce((m, w) => (w.normal[0] * look[0] + w.normal[1] * look[1] > m.normal[0] * look[0] + m.normal[1] * look[1] ? w : m));
  const same = walls.filter((w) => w.normal[0] * best.normal[0] + w.normal[1] * best.normal[1] > 0.99);
  const along = same.flatMap((w) => [w.a, [w.a[0] + w.dir[0] * w.length, w.a[1] + w.dir[1] * w.length] as Pt])
    .map((p) => ({ p, s: p[0] * best.dir[0] + p[1] * best.dir[1] })).toSorted((m, n) => m.s - n.s);
  const [first, last] = [along[0]!, along.at(-1)!];
  return { at: [(first.p[0] + last.p[0]) / 2, (first.p[1] + last.p[1]) / 2], turn: best.turn, length: last.s - first.s };
}

/** Which way the front of each building looks in the photos. */
export const LOOK = {
  [MUSEUM]: [-1, 0.4], [ADDA]: [0.4, 1], [PARASKEVAS]: [-0.4, -1], [SUEZ]: [0.4, 1], [SINIGALLIA]: [-0.4, -1],
} as const satisfies Record<string, Pt>;

/** Where the Adda Building's entrances cover the wall behind them. */
export function addaDoors(area: Pick<Area, 'buildings'>): Pt[] {
  const building = area.buildings.find((b) => b.id === ADDA);
  if (!building) return [];
  const { at, turn } = sideOf(building, LOOK[ADDA]);
  return ADDA_DOORS.x.map((x): Pt => [at[0] + Math.cos(turn) * x, at[1] - Math.sin(turn) * x]);
}

/** The round corner of the Société Immobilière on Al Horeya Road: the middle of the tower, and the way it looks. */
export function societeCorner(building: Building): { at: Pt; turn: number } {
  const [cx, cz] = ringCentroid(building.outer);
  const corner = building.outer.reduce((m, p) => (p[1] > m[1] ? p : m));
  const away = Math.hypot(corner[0] - cx, corner[1] - cz);
  const [x, z] = [(corner[0] - cx) / away, (corner[1] - cz) / away];
  return { at: [corner[0] - x * TOWER.inside, corner[1] - z * TOWER.inside], turn: Math.atan2(x, z) };
}

/** Villa Averino's little tower stands on its south-east corner. */
export const turretAt = (building: Building): Pt => building.outer.reduce((m, p) => (p[0] > m[0] ? p : m));

/** What the player walks around, besides the walls. */
export function eastOutlines(area: Area): Pt[][] {
  const box = ({ at, turn }: { at: Pt; turn: number }, half: number, back: number, front: number): Pt[] => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    return ([[-half, back], [half, back], [half, front], [-half, front]] as Pt[]).map(([x, z]) => [at[0] + x * c + z * s, at[1] - x * s + z * c]);
  };
  const of = (id: string) => area.buildings.find((b) => b.id === id);
  const [museum, villa, societe, averino] = [of(MUSEUM), of(SINIGALLIA), of(SOCIETE), of(AVERINO)];
  return [
    box({ at: COLUMN, turn: 0 }, COLUMN_HALF, -COLUMN_HALF, COLUMN_HALF),
    ...(museum ? [box(sideOf(museum, LOOK[MUSEUM]), PORTICO.wide / 2, -1, PORTICO.deep)] : []),
    ...(villa ? [
      box(sideOf(villa, LOOK[SINIGALLIA]), PORCH.wide / 2, -1, PORCH.deep),
      ...[-1, 1].map((s) => {
        const { at, turn } = sideOf(villa, LOOK[SINIGALLIA]);
        const x = (s * (FENCE.gate + FENCE.half)) / 2;
        const middle: Pt = [at[0] + Math.cos(turn) * x, at[1] - Math.sin(turn) * x];
        return box({ at: middle, turn }, (FENCE.half - FENCE.gate) / 2, FENCE.out - 0.2, FENCE.out + 0.2);
      }),
    ] : []),
    ...(societe ? [Array.from({ length: 16 }, (_, i): Pt => {
      const { at } = societeCorner(societe);
      return [at[0] + Math.cos((i / 8) * Math.PI) * TOWER.radius, at[1] + Math.sin((i / 8) * Math.PI) * TOWER.radius];
    })] : []),
    ...(averino ? [box({ at: turretAt(averino), turn: sideOf(averino, [1, -0.5]).turn }, TURRET_HALF, -TURRET_HALF, TURRET_HALF)] : []),
  ];
}
