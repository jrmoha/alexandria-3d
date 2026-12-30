import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import type { Dressed } from './geometry/buildings.ts';
import type { Label } from './labels.ts';

/** The hall of Raml Station: a round concrete roof with two arms, open below. Its outline in OSM is the roof. */
export const HALL = 'way/614224641';
/** node/9388509252 in OSM: the clock of the tower. raml.json has no field for it. */
export const CLOCK: Pt = [121.06, -121.43];
/** The Al-Abyad bookshop, a stand of its own in front of the hall. */
export const BOOKS = 'node/9407937892';

/** The fava bean shop under the roof, in the middle of the brick wall. */
export const FOUL = 'photo/foul-ahmed';

export const ROOF = { low: 3.3, high: 3.95 } as const;
/** How far the clock's hands are turned from twelve, clockwise in radians, at an hour from 0 to 24. */
export function handAngles(hour: number): { hour: number; minute: number } {
  // The same minute as on the map's own clock.
  const minutes = Math.round(hour * 60);
  return { hour: ((minutes % 720) / 720) * Math.PI * 2, minute: ((minutes % 60) / 60) * Math.PI * 2 };
}
export const TOWER = { half: 1.5, brick: 12.5 } as const;
export const PILLAR = 0.38;
/** The round part of the roof. */
const ROUND: Pt = [116.6, -118.4];
/** The brick shops below it: half a circle, with its straight back along the roof's inner edge. */
export const CORE = { at: [117, -118.8] as Pt, r: 5.4 } as const;
/** Everything looks south-west, over the square. */
export const TURN = Math.atan2(-0.75, 0.66);
export const STAND = { wide: 3.4, deep: 2.6, high: 2.9 } as const;

/** A spot in front of `at`, along the wall and out of it. */
export const spotAt = ([x, z]: Pt, along: number, out: number): Pt => [
  x + Math.cos(TURN) * along + Math.sin(TURN) * out, z - Math.sin(TURN) * along + Math.cos(TURN) * out,
];

/** One row under each arm, and a ring under the round part. The number and spots are made up by rule. */
export const PILLARS: Pt[] = [
  ...Array.from({ length: 7 }, (_, i): Pt => {
    const t = TURN + ((i - 3) / 3) * 1.45;
    return [ROUND[0] + Math.sin(t) * 8.9, ROUND[1] + Math.cos(t) * 8.9];
  }),
  ...([[[115.6, -126.9], [137, -142.4]], [[126.4, -117.4], [144.2, -134.7]]] as [Pt, Pt][]).flatMap(([a, b]) =>
    Array.from({ length: 6 }, (_, i): Pt => [a[0] + ((b[0] - a[0]) * i) / 5, a[1] + ((b[1] - a[1]) * i) / 5])),
];

const square = (at: Pt, wide: number, deep: number): Pt[] =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i = 0, j = 0]) => spotAt(at, i * wide, j * deep));

const stand = ({ places }: Pick<Area, 'places'>) => places.find((p) => p.id === BOOKS);

/** What the player walks around, now that the hall is open. */
export function terminalOutlines(area: Area): Pt[][] {
  if (!area.buildings.some((b) => b.id === HALL)) return [];
  const books = stand(area);
  return [
    square(CLOCK, TOWER.half, TOWER.half),
    Array.from({ length: 13 }, (_, i): Pt => spotAt(CORE.at, Math.cos((i * Math.PI) / 12) * CORE.r, Math.sin((i * Math.PI) / 12) * CORE.r)),
    ...PILLARS.map((p) => square(p, PILLAR, PILLAR)),
    ...(books ? [square(books.at, STAND.wide / 2, STAND.deep / 2)] : []),
  ];
}

/** The bookshop's name on its own stand, and the name over the middle shop. */
export function terminalSigns(area: Pick<Area, 'places'>): Label[] {
  const sign = (id: string, front: Pt, up: number, maxWidth: number): Label[] => {
    const place = area.places.find((p) => p.id === id);
    return place ? [{ id, name: place.name, kind: 'shop', at: [front[0], up, front[1]], turn: TURN, size: 0.46, maxWidth }] : [];
  };
  const books = stand(area);
  return [
    ...(books ? sign(BOOKS, spotAt(books.at, 0, STAND.deep / 2 + 0.06), STAND.high - 0.35, STAND.wide - 0.3) : []),
    ...sign(FOUL, spotAt(CORE.at, 0, CORE.r + 0.2), 2.72, 2.4),
  ];
}

/** The hall has its own shape, so it isn't drawn as a block with windows. */
export const withoutHall = (dressed: Dressed[]) => dressed.filter((d) => d.building.id !== HALL);
