import { cutRing } from '../shared/clip.ts';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { type Wall, wallsOf } from './walls.ts';

type Building = Area['buildings'][number];

/** The theatre's name and plot in OSM. The hall itself is a building without a name. */
export const OPERA = 'way/29975393';
export const HALL_FRONT = 'way/1050648007';
/** The Cordahi Building on Al Horeya Road. You reach the opera house through an arch in it. */
export const GATE = 'way/1050648006';

/** The middle of the hall's front, with the three doors, is lower than its two wings. */
export const MIDDLE = { half: 9.2, high: 9.2, deep: 8 } as const;

const dot = (a: Pt, b: Pt) => a[0] * b[0] + a[1] * b[1];
const back = ([x, z]: Pt): Pt => [-x, -z];
/** A way to place things in front of a point: `x` to its right, seen from outside, and `z` out of the wall. */
const spotter = (at: Pt, turn: number) => {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return (x: number, z: number): Pt => [at[0] + c * x + s * z, at[1] - s * x + c * z];
};
export type Spot = { at: Pt; turn: number; spot: (x: number, z: number) => Pt };

/** The hall's wall toward the court, to the south-east. */
const courtWall = (hall: Building): Wall => wallsOf(hall, []).reduce((best, w) => (w.normal[1] > best.normal[1] ? w : best));

export function hallFront(hall: Building): Spot & { length: number } {
  const { a, dir, length, turn } = courtWall(hall);
  const at: Pt = [a[0] + (dir[0] * length) / 2, a[1] + (dir[1] * length) / 2];
  return { at, turn, length, spot: spotter(at, turn) };
}

/** The hall in four blocks: two wings, the lower middle, and the rest behind them. */
export function hallBlocks(hall: Building): Building[] {
  const { normal, a, dir } = courtWall(hall);
  const { at } = hallFront(hall);
  const line = dot(a, normal) - MIDDLE.deep;
  const strip = cutRing(hall.outer, normal, line);
  const [left, right] = [dot(at, dir) - MIDDLE.half, dot(at, dir) + MIDDLE.half];
  return [
    { ...hall, outer: cutRing(hall.outer, back(normal), -line) },
    { ...hall, outer: cutRing(strip, back(dir), -left) },
    { ...hall, outer: cutRing(strip, dir, right) },
    { ...hall, outer: cutRing(cutRing(strip, dir, left), back(dir), -right), height: MIDDLE.high },
  ];
}

/** The footpath through the arch (`way/1050648009`), from the street to the court. */
export const PASSAGE: readonly [Pt, Pt] = [[219.5, 437.41], [206.95, 410.01]];
/** Half the width of the cut in the building, and of the part you can walk through. */
export const ARCH = { cut: 3.3, open: 2.2 } as const;
/** The width of the stone pier on each side of the cut. */
export const PIER = 2;

export function gateFront(): Spot & { length: number } {
  const [at, end] = PASSAGE;
  const turn = Math.atan2(at[0] - end[0], at[1] - end[1]);
  return { at, turn, length: Math.hypot(at[0] - end[0], at[1] - end[1]), spot: spotter(at, turn) };
}

/** The building on both sides of the passage. What hangs over the passage is drawn on its own. */
export function gateBlocks(building: Building): Building[] {
  const { at, turn } = gateFront();
  const across: Pt = [Math.cos(turn), -Math.sin(turn)];
  const middle = dot(at, across);
  return [
    { ...building, outer: cutRing(building.outer, across, middle + ARCH.cut) },
    { ...building, outer: cutRing(building.outer, back(across), ARCH.cut - middle) },
  ];
}

/** The open passage, shaped like a building, so nothing on the walls beside it hangs into it. */
export function passageBlock(building: Building): Building {
  const { length, spot } = gateFront();
  const { cut } = ARCH;
  return { ...building, id: `${GATE}/passage`, outer: [spot(-cut, 1.5), spot(cut, 1.5), spot(cut, -length - 1.5), spot(-cut, -length - 1.5)] };
}

/** For the player: the same buildings, with the arch open. */
export const openGate = (buildings: Area['buildings']) => buildings.flatMap((b) => (b.id === GATE ? gateBlocks(b) : [b]));

/** Where OSM puts the statue of Nubar Pasha. */
export const nubarAt = (area: Area): Pt | null => area.places.find((p) => p.id === 'node/9654262396')?.at ?? null;
/** Half the statue's lowest step. */
export const NUBAR_HALF = 1.6;

/** The columns and flower pots before the doors, the columns in the passage, and the statue. */
export function operaOutlines(area: Area): Pt[][] {
  const hall = area.buildings.find((b) => b.id === HALL_FRONT);
  if (!hall) return [];
  const box = ({ spot }: Pick<Spot, 'spot'>, x0: number, x1: number, z0: number, z1: number) => [spot(x0, z0), spot(x1, z0), spot(x1, z1), spot(x0, z1)];
  const [front, gate, at] = [hallFront(hall), gateFront(), nubarAt(area)];
  const h = NUBAR_HALF;
  return [
    box(front, -MIDDLE.half - 0.4, MIDDLE.half + 0.4, 0, 2.2),
    ...[-1, 1].map((s) => box(gate, s * ARCH.open, s * ARCH.cut, -gate.length, 0)),
    ...(at ? [box({ spot: spotter(at, front.turn) }, -h, h, -h, h)] : []),
  ];
}
