import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import type { Label } from './labels.ts';
import { type Wall, wallsOf } from './walls.ts';

type Building = Area['buildings'][number];

export const FEITER = 'way/1316730736';
/** The low shop row on the left: its share of the front, how deep it is and how high, in meters. */
export const LOW = { share: 0.52, deep: 9, high: 5 } as const;

/** The wall toward the street, to the south. */
export const feiterFront = (building: Building): Wall =>
  wallsOf(building, []).filter((w) => w.length > 15).reduce((best, w) => (w.normal[1] > best.normal[1] ? w : best));

/** The low row and the brick building behind and beside it. Together they keep the real outline. */
export function feiterBlocks(building: Building): { low: Building; tall: Building } | null {
  const { outer } = building;
  // The street side runs from its west end to its east end.
  const i = outer.findIndex((p, k) => {
    const q = outer[(k + 1) % outer.length]!;
    return Math.hypot(q[0] - p[0], q[1] - p[1]) > 20 && q[0] - p[0] > 15;
  });
  if (i < 1) return null;
  const [before, west, east] = [outer[i - 1]!, outer[i]!, outer[(i + 1) % outer.length]!];
  const back = LOW.deep / Math.hypot(before[0] - west[0], before[1] - west[1]);
  const inward: Pt = [(before[0] - west[0]) * back, (before[1] - west[1]) * back];
  const middle: Pt = [west[0] + (east[0] - west[0]) * LOW.share, west[1] + (east[1] - west[1]) * LOW.share];
  const [behindWest, behindMiddle]: [Pt, Pt] = [[west[0] + inward[0], west[1] + inward[1]], [middle[0] + inward[0], middle[1] + inward[1]]];
  return {
    low: { ...building, outer: [behindWest, west, middle, behindMiddle], height: LOW.high },
    tall: { ...building, outer: outer.toSpliced(i, 1, behindWest, behindMiddle, middle) },
  };
}

/** The name in script letters, over both halves of the shops. */
export function feiterSigns(buildings: readonly Building[]): Label[] {
  const building = buildings.find((b) => b.id === FEITER);
  const blocks = building && feiterBlocks(building);
  if (!blocks) return [];
  const { a, dir, normal, length, turn } = feiterFront(building);
  // Distances are from the west end.
  const from = (d: number, up: number): Label['at'] => {
    const along = dir[0] > 0 ? d : length - d;
    return [a[0] + dir[0] * along + normal[0] * 0.14, up, a[1] + dir[1] * along + normal[1] * 0.14];
  };
  const split = length * LOW.share;
  const sign = { name: 'Mohamed Feiter محمد فيطر', kind: 'shop' as const, turn, size: 0.6 };
  return [
    { ...sign, id: 'sign/feiter-row', at: from(split / 2, LOW.high * 0.87), maxWidth: split - 0.5 },
    { ...sign, id: 'sign/feiter', at: from((split + length) / 2, (building.height / 3) * 0.87), maxWidth: length - split - 0.5 },
  ];
}
