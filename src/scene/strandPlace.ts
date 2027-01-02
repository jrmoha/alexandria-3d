import type { Facade } from '../shared/facades.ts';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import type { Dressed } from './geometry/buildings.ts';
import type { Label } from './labels.ts';

type Building = Area['buildings'][number];

/** The generated plot on the corner of Al Iskandar Al Akbar and Safia Zaghloul Streets. Street photo 3 shows an old cinema there. */
export const STRAND = 'gen/way/178125339/1/r/6';
/** The only place of the map with a front in this building: street photo 3 shows what else is there. */
export const BASKIN_ROBBINS = 'ovt/50e6504d-05a9-4d1a-8d15-67278ac18f04';
/** Santos stands on its roof. The map has the café's name only there. */
export const SANTOS_PLACE = 'ovt/439bdf2a-9f00-484f-a5d9-e2d078580fa9';
/** Meters: how far the ground floor stands back behind the columns, and the radius of the round corner. */
export const BACK = 1.8;
export const ROUND = 6;
/** This branch of the pharmacy is in none of our sources, so its spot comes from the photo: between the cinema and Baskin Robbins. */
export const EZABY = { id: 'sign/ezaby', name: 'العزبى', kind: 'pharmacy', at: [99.3, -57.3] as Pt };
const BOARD = 'sign/ezaby-board';
/** Names that stand higher on the front. They are not more shops. */
export const STRAND_NAMES: ReadonlySet<string> = new Set([BOARD, 'sign/strand', 'sign/santos']);

/** From the corner x runs along Al Iskandar Al Akbar Street and z along Safia Zaghloul Street, and the streets are at x < 0 and z < 0. */
export function strandFrame({ outer }: Pick<Building, 'outer'>) {
  const [at, far, , side] = outer as [Pt, Pt, Pt, Pt];
  const [long, deep] = [Math.hypot(far[0] - at[0], far[1] - at[1]), Math.hypot(side[0] - at[0], side[1] - at[1])];
  const turn = Math.atan2(-(far[1] - at[1]), far[0] - at[0]);
  const spot = (x: number, z: number): Pt => [at[0] + Math.cos(turn) * x + Math.sin(turn) * z, at[1] - Math.sin(turn) * x + Math.cos(turn) * z];
  return { at, turn, long, deep, spot };
}

/** The front as one line, from Baskin Robbins around the corner. */
export const strandLine = (long: number, deep: number): Pt[] => [[long, 0], ...Array.from({ length: ARC + 1 }, (_, i): Pt => {
  const t = (i / ARC) * (Math.PI / 2);
  return [ROUND - Math.sin(t) * ROUND, ROUND - Math.cos(t) * ROUND];
}), [0, deep]];
const ARC = 10;
/** The building with its round corner. You can't walk behind the columns, because the stone base is in the way. */
export function strandBuilding(building: Building): Building {
  const { long, deep, spot } = strandFrame(building);
  return { ...building, outer: [...strandLine(long, deep), [long, deep] as Pt].map(([x, z]) => spot(x, z)) };
}

/** The ground floor with its shops, behind the columns. What is above it is in strand.ts. */
export function strandBlock({ building, facade }: Dressed): Dressed {
  const { long, deep, spot } = strandFrame(building);
  const plain: Facade = {
    ...facade, windows: 'none', shutters: 'none', heads: ['none'], round: [], balcony: { rail: 'iron', where: 'none', from: 1 }, roof: 'plain',
    ground: 'shops', wall: '#a9aaab', trim: '#8f9294',
  };
  return { facade: plain, building: { ...building, outer: [spot(BACK, BACK), spot(long - IN, BACK), spot(long - IN, deep - IN), spot(BACK, deep - IN)] } };
}
/** Two walls in the same place would flicker, so this one ends a little inside the floors above. */
const IN = 0.05;
/** The whole plot again, from the block with the ground floor. */
export function strandPlot(block: Building): Building {
  const { long, deep, spot } = strandFrame(block);
  return { ...block, outer: [spot(-BACK, -BACK), spot(long + IN, -BACK), spot(long + IN, deep + IN), spot(-BACK, deep + IN)] };
}
/** Meters to the walls of the neighbors, which are generated. KFC touches this building in the photo. */
const GAPS = { kfc: 1, side: 2.5 };
/** The open space behind the columns and the gaps beside it. No shop of a neighbor opens into it. */
export const strandSpace = (blocks: readonly Building[]): Pt[][] => blocks.filter((b) => b.id === STRAND).map((building) => {
  const { long, deep, spot } = strandFrame(building);
  const [end, side] = [long + GAPS.kfc, deep + GAPS.side];
  return [spot(-BACK, -BACK), spot(long, -BACK), spot(long, 0.5 - BACK), spot(end, 0.5 - BACK), spot(end, BACK * 2), spot(0, BACK * 2), spot(0, deep), spot(BACK, deep), spot(BACK, side), spot(-BACK * 2, side), spot(-BACK * 2, deep), spot(-BACK, deep)];
});

/** The pharmacy's sign at the street and its big board, the cinema's old name on the round corner, and Santos on the roof. */
export function strandSigns(building: Building): Label[] {
  const { turn, long, spot } = strandFrame(building);
  const sign = (id: string, name: string, [x, z]: [number, number], up: number, size: number, maxWidth: number, around = Math.PI): Label => {
    const [east, south] = spot(x, z);
    return { id, name, kind: 'shop', at: [east, up, south], turn: Math.atan2(Math.sin(turn + around), Math.cos(turn + around)), size, maxWidth };
  };
  const bay = (long - BACK) / 4;
  const corner = ROUND * (1 - Math.SQRT1_2) - NAME_OUT * Math.SQRT1_2;
  return [
    sign(EZABY.id, EZABY.name, [BACK + bay * 2, BACK - 0.14], 3.48, 0.5, bay * 2 - 0.41),
    sign(BOARD, EZABY.name, [PHARMACY.x + 0.5, -0.2], 5.85, 1.5, 4),
    sign('sign/strand', 'سينما ستراند', [corner, corner], 7.5, 0.62, 4.4, Math.PI * 1.25),
    sign('sign/santos', 'Santos', [PHARMACY.x, 0.28], 13.4, 1.5, 6),
  ];
}
/** The pharmacy's blue board: its middle and its width. */
export const PHARMACY = { x: 8.6, wide: 5.2 } as const;
/** How far the letters on the corner stand in front of the curve. */
export const NAME_OUT = 0.5;
