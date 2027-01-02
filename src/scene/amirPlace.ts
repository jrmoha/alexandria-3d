import type { Facade } from '../shared/facades.ts';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import type { Dressed } from './geometry/buildings.ts';
import type { Label } from './labels.ts';
import { type Wall, wallsOf, wind } from './walls.ts';

type Building = Area['buildings'][number];

/** OSM has the cinema as a point inside this building, which reaches Al Horeya Road. */
export const AMIR = 'way/604771021';
export const AMIR_LATIN = 'sign/amir-latin';
export const AMIR_PLACE = 'node/3051887859';
/** Meters: how far the front stands back behind the building line, and how deep the plain block behind it is. */
export const BACK = 3;
const DEEP = 5;
export const PALE = '#dacdae';
export const BOARD_GREEN = '#a9bca8';
/** How far the canopy reaches over the sidewalk, which is 1 m wide here. */
export const REACH = 0.8;

/** The wall on Al Horeya Road, to the north. */
const roadWall = (building: Building): Wall => wallsOf(building, []).reduce((best, w) => (w.normal[1] < best.normal[1] ? w : best));

/** The middle of the building line. From there x runs to the right as you look at the front, and z toward the road. */
export function amirFront(building: Building) {
  const { a, dir, length, turn } = roadWall(building);
  const at: Pt = [a[0] + (dir[0] * length) / 2, a[1] + (dir[1] * length) / 2];
  const spot = (x: number, z: number): Pt => [at[0] + Math.cos(turn) * x + Math.sin(turn) * z, at[1] - Math.sin(turn) * x + Math.cos(turn) * z];
  return { at, turn, half: length / 2, spot };
}

/** The building with its road wall moved back by `back` meters, and the two new corners. */
function cut(building: Building, back: number): { outer: Pt[]; from: Pt; to: Pt } {
  const wall = roadWall(building);
  const ring = wind(building.outer, true);
  const start = ring.indexOf(wall.a);
  const end = (start + 1) % ring.length;
  const inward = (p: Pt, q: Pt): Pt => {
    const step = back / -((q[0] - p[0]) * wall.normal[0] + (q[1] - p[1]) * wall.normal[1]);
    return [p[0] + (q[0] - p[0]) * step, p[1] + (q[1] - p[1]) * step];
  };
  const [from, to] = [inward(ring[start]!, ring.at(start - 1)!), inward(ring[end]!, ring[(end + 1) % ring.length]!)];
  return { outer: ring.map((p, i) => (i === start ? from : i === end ? to : p)), from, to };
}

/** The building without the open space under the canopy. */
export const amirBuilding = (building: Building): Building => ({ ...building, outer: cut(building, BACK).outer });

/** A plain block behind the cinema's front, and the rest of the building with its usual walls. */
export function amirBlocks({ building, facade }: Dressed): Dressed[] {
  const [front, rest] = [cut(building, BACK), cut(building, BACK + DEEP)];
  const plain: Facade = {
    ...facade, windows: 'none', shutters: 'none', heads: ['none'], round: [], balcony: { rail: 'iron', where: 'none', from: 1 }, roof: 'plain',
    ground: 'windows', wall: PALE, trim: PALE,
  };
  return [
    { facade: plain, building: { ...building, outer: [front.from, front.to, rest.to, rest.from] } },
    { facade, building: { ...building, outer: rest.outer } },
  ];
}
/** The open space under the canopy. No shop of a neighbor opens into it. */
export const amirSpace = (dressed: readonly Dressed[]): Pt[][] => dressed.filter((d) => d.building.id === AMIR && d.facade.windows === 'none').map(({ building }) => {
  const [from, to] = building.outer as [Pt, Pt];
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const out: Pt = [((to[1] - from[1]) / long) * BACK, (-(to[0] - from[0]) / long) * BACK];
  return [from, to, [to[0] + out[0], to[1] + out[1]], [from[0] + out[0], from[1] + out[1]]];
});

/** The green board over the canopy: its middle, its size, and where its face is. */
export const BOARD = { x: -2.5, low: 6.8, high: 10.8, wide: 8.2, z: -1.75 } as const;

/** Both names on the board, as in street photo 15. The distributor's logo stays out. */
export function amirSigns(buildings: readonly Building[]): Label[] {
  const building = buildings.find((b) => b.id === AMIR);
  if (!building) return [];
  const { spot, turn } = amirFront(building);
  return ([['sign/amir', 'سينما أمير', 0.5, 9.25, 1.5, 6], [AMIR_LATIN, 'Amir Cinema', 1.3, 7.55, 0.76, 5]] as const).map(([id, name, x, up, size, maxWidth]) => {
    const [east, south] = spot(BOARD.x + x, BOARD.z - 0.1);
    return { id, name, kind: 'shop', at: [east, up, south], turn, size, maxWidth };
  });
}

/** What you can't walk through, from left to right: the stone tower, the two poster cases under the piers, and the stone on the right. */
export const SOLID = [
  { x: [-11.2, -7.7], z: [-BACK, 0] }, { x: [-6.5, -4.3], z: [-BACK, -0.7] }, { x: [5, 7.2], z: [-BACK, -0.7] }, { x: [8.4, 11.2], z: [-BACK, -0.7] },
] as const;
export function amirOutlines({ buildings }: Pick<Area, 'buildings'>): Pt[][] {
  const building = buildings.find((b) => b.id === AMIR);
  if (!building) return [];
  const { spot } = amirFront(building);
  return SOLID.map(({ x, z }) => [spot(x[0], z[0]), spot(x[1], z[0]), spot(x[1], z[1]), spot(x[0], z[1])]);
}
