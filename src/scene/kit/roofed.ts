import type { Shade } from './front.ts';
import type { Mark } from './wear.ts';

/** How far down a balcony keeps rain off the wall, and how softly that ends at its sides, in meters. */
export const SHELTER = { drop: 1.5, side: 0.15 };
/** The balcony over a stretch of a mark, in meters from the lower corner of the mark: where it starts, where it ends, and how high it is. */
export type Roof = readonly [from: number, to: number, up: number];
/** A stretch of a mark, from 0 to 1 along it. */
export type Stretch = { mark: Mark; from: number; to: number; roof: Roof };
const OPEN: Roof = [-9, -9, -9];

/** Cuts every mark of rain or dirt where a balcony starts and ends, so that each stretch knows what is over it. Nothing moves. */
export function roofed(marks: readonly Mark[], shades: readonly Shade[]): Stretch[] {
  const balconies = shades.filter((s) => s.dark === 1);
  const byPlace = new Map<string, Shade[]>();
  const cell = (x: number, z: number) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  for (const s of balconies) for (const key of along(s.from, s.to).map(([x, z]) => cell(x, z))) byPlace.set(key, [...(byPlace.get(key) ?? []), s]);

  return marks.flatMap((mark): Stretch[] => {
    const { kind, at, dir, size: [wide, tall] } = mark;
    if (kind !== 'run' && kind !== 'dirt') return [{ mark, from: 0, to: 1, roof: OPEN }];
    const near = new Set(along(at, [at[0] + dir[0] * wide, 0, at[2] + dir[1] * wide]).flatMap(([x, z]) =>
      [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => byPlace.get(cell(x + i * CELL, z + j * CELL)) ?? []))));
    const roofs = [...near].flatMap((s): Roof[] => {
      const place = ([x, , z]: Shade['from']) => [(x - at[0]) * dir[0] + (z - at[2]) * dir[1], (x - at[0]) * dir[1] - (z - at[2]) * dir[0]] as const;
      const [[a, off], [b, offEnd]] = [place(s.from), place(s.to)];
      const up = s.from[1] - at[1];
      const hit = Math.max(Math.abs(off), Math.abs(offEnd)) < 0.3 && Math.max(a, b) > -SHELTER.side && Math.min(a, b) < wide + SHELTER.side && up > 0 && up - SHELTER.drop < tall;
      return hit ? [[Math.min(a, b), Math.max(a, b), up]] : [];
    });
    const cuts = [...new Set([0, wide, ...roofs.flatMap(([a, b]) => [a - SHELTER.side, b + SHELTER.side])])].filter((c) => c >= 0 && c <= wide).sort((a, b) => a - b);
    const shared = ([, , up]: Roof) => Math.min(tall, up) - Math.max(0, up - SHELTER.drop);
    return cuts.slice(1).map((to, i) => {
      const middle = (cuts[i]! + to) / 2;
      const over = roofs.filter(([a, b]) => middle > a - SHELTER.side && middle < b + SHELTER.side);
      return { mark, from: cuts[i]! / wide, to: to / wide, roof: over.reduce((best, r) => (best === OPEN || shared(r) > shared(best) ? r : best), OPEN) };
    });
  });
}

/** Balconies are looked up by place, because comparing every mark with every balcony of the area would slow down the start. */
const CELL = 8;
const along = (from: Shade['from'], to: Shade['to']): [x: number, z: number][] => {
  const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[2] - from[2]) / CELL));
  return Array.from({ length: steps + 1 }, (_, i) => [from[0] + ((to[0] - from[0]) * i) / steps, from[2] + ((to[2] - from[2]) * i) / steps]);
};
