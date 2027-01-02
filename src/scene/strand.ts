import { type BufferGeometry, CylinderGeometry, ExtrudeGeometry, Shape } from 'three';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import type { Box } from './details.ts';
import { block } from './geometry/arches.ts';
import { painted } from './geometry/painted.ts';
import { BACK, NAME_OUT, PHARMACY, ROUND, STRAND, strandFrame, strandLine, strandPlot } from './strandPlace.ts';

// Read from street photo 3, see docs/reference/buildings.md. Sizes are estimates.
const [WHITE, JOINT, GREY, CONCRETE, FRAME, BLUE, DARK, BARS, WOOD, STONE, METAL] = [
  '#d6d7da', '#a3a5a9', '#5d6064', '#aeaca6', '#b9bbbf', '#1f3f9a', '#37332f', '#6a655e', '#96775a', '#77766f', '#b4b6b8'];
/** Meters: the underside of the slab over the shops, its top, and the top of the walls. */
const [UNDER, SLAB, TOP] = [3.97, 4.42, 11.9];

/** The pieces of the front, in meters along it. */
function frontLine(long: number, deep: number) {
  const points = strandLine(long, deep);
  let total = 0;
  const pieces = points.slice(1).map((q, i) => {
    const p = points[i]!;
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const from = total;
    total += length;
    return { p, dir: [(q[0] - p[0]) / length, (q[1] - p[1]) / length] as Pt, from, to: total };
  });
  return { points, pieces, total };
}

export function strandModel(buildings: Area['buildings']): BufferGeometry[] {
  const building = buildings.find((b) => b.id === STRAND);
  if (!building) return [];
  const { at, turn, long, deep } = strandFrame(building);
  const { points, pieces, total } = frontLine(long, deep);
  /** Turns pieces to the front at `s` meters along it: x to the right as you look at it, z toward the street. */
  const along = (s: number, parts: BufferGeometry[]) => {
    const { p, dir, from } = pieces.find((l) => s <= l.to) ?? pieces.at(-1)!;
    const [x, z] = [p[0] + dir[0] * (s - from), p[1] + dir[1] * (s - from)];
    return parts.map((g) => g.rotateY(Math.atan2(-dir[1], dir[0])).translate(x, 0, z));
  };
  /** A band that follows the front between two spots. */
  const band = (start: number, end: number, low: number, high: number, back: number, front: number, hex: string) => pieces.flatMap(({ from, to }) => {
    const [a, b] = [Math.max(from, start), Math.min(to, end)];
    if (b - a < 0.01) return [];
    // The pieces of the curve meet at the front.
    const more = to - from < 2 ? Math.max(0, front) * 0.16 : 0;
    return along((a + b) / 2, [block(0, b - a + more, low, high, back, front, hex)]);
  });
  const upright = (spots: readonly number[], wide: number, low: number, high: number, front: number, hex: string) => spots.flatMap((s) => along(s, [block(0, wide, low, high, 0, front, hex)]));

  const ring = new Shape();
  [...points, [long, deep] as Pt].forEach(([x, z], i) => (i ? ring.lineTo(x, z) : ring.moveTo(x, z)));
  const volume = (low: number, high: number, hex: string) => painted(new ExtrudeGeometry(ring, { depth: high - low, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, high, 0), hex);

  const pharmacy = long - PHARMACY.x;
  const middle = long - ROUND + (ROUND * Math.PI) / 4;
  const bay = (long - BACK) / 4;
  const [left, right] = [pharmacy - PHARMACY.wide / 2, pharmacy + PHARMACY.wide / 2];
  /** Flat boards in front of the round corner. */
  const sag = ROUND * (1 - Math.SQRT1_2);
  const flat = (parts: BufferGeometry[]) => parts.map((g) => g.rotateY(Math.PI * 1.25).translate(sag, 0, sag));
  const sideGlass = [middle + 4.9, total - 0.5] as const;
  const inner = deep - BACK;

  const solid = [
    volume(UNDER, TOP, WHITE), ...band(0, total, UNDER, SLAB, 0, 0.08, CONCRETE), ...band(0, total, TOP, TOP + 0.8, -0.2, 0.04, WHITE),
    // Joints between the white panels.
    ...[10.45, 11.2, TOP].flatMap((y) => band(0, total, y, y + 0.03, 0, 0.05, JOINT)),
    ...upright([2.2, 4.5, 6.8, 9.1, 11.4, 13.7, 16, 18.3, 20.6, 22.9], 0.03, 10.1, TOP, 0.02, JOINT),
    // Grey metal over Baskin Robbins, with one window.
    ...band(0, left - 0.02, SLAB, 7.2, 0, 0.06, GREY),
    // The pharmacy's board, without its logo, under a wide window.
    ...along(pharmacy, [block(0, PHARMACY.wide, SLAB, 7.1, 0, 0.18, BLUE), ...[-1.7, 0, 1.7].map((x) => block(x, 0.4, 7.1, 7.16, 0.1, 0.5, METAL))]),
    ...upright([left - 0.1, pharmacy - 0.3, right + 0.3], 0.14, 7.5, 10.05, 0.1, FRAME),
    // The cinema's old name on a white box, over an empty board.
    ...flat([block(0, 6.2, 7.05, 7.95, -1.5, NAME_OUT - 0.02, WHITE), block(0, 5.9, SLAB + 0.1, 6.95, -1.4, 0.2, '#dfdfdc')]),
    ...upright([-3.1, -1.25, 1.25, 3.1].map((s) => middle + s), 0.3, 7.95, 10.05, 0.14, FRAME),
    ...upright([0, 0.5, 1].map((k) => sideGlass[0] + (sideGlass[1] - sideGlass[0]) * k), 0.14, 7.5, 10.05, 0.1, FRAME),
    // Worn wall beside the board, where panels are gone.
    ...band(middle + 3.6, total, SLAB, 7.1, 0, 0.03, '#8d8578'), ...band(middle + 3.6, total, 5.9, 6.2, 0, 0.1, '#6c655b'),
    // Round columns on a low stone base with a railing. Simpler than in the photo, where the railing also has a short piece in front of Baskin Robbins.
    volume(0.06, 0.4, STONE),
    ...Array.from({ length: 7 }, (_, i) => bay + 0.1 + (i * (total - bay - 0.45)) / 6).flatMap((s) => along(s, [painted(new CylinderGeometry(0.2, 0.2, UNDER - 0.4, 12).translate(0, (UNDER + 0.4) / 2, -0.35), CONCRETE)])),
    ...[0.85, 1.3].flatMap((y) => band(bay + 0.3, total - 0.2, y, y + 0.05, -0.1, -0.05, METAL)),
    ...Array.from({ length: 12 }, (_, i) => bay + 0.3 + (i * (total - bay - 0.5)) / 11).flatMap((s) => along(s, [block(0, 0.05, 0.4, 1.35, -0.1, -0.05, METAL)])),
    // The generated outlines leave a gap beside KFC, and in the photo there is none.
    block(long + 0.34, 0.72, 0, TOP, 0.3, 0.6, GREY),
    // The closed cinema: dark behind the columns, and wooden boards on the side street.
    block(BACK + bay / 2, bay, 0.4, UNDER, BACK - 0.16, BACK, DARK), block(BACK - 0.08, 0.16, 0.4, UNDER, BACK - 0.16, deep, DARK), block(BACK - 0.11, 0.22, 0.4, 2.3, BACK + inner * 0.45, deep, WOOD),
    // Metal grilles in front of the dark.
    ...Array.from({ length: 9 }, (_, i) => block(BACK + ((i + 0.5) * bay) / 9, 0.04, 0.4, 3.2, BACK - 0.24, BACK - 0.2, BARS)), ...[0.9, 2, 3.2].map((y) => block(BACK + bay / 2, bay, y, y + 0.05, BACK - 0.25, BACK - 0.19, BARS)),
    ...Array.from({ length: 15 }, (_, i) => block(BACK - 0.24, 0.04, 0.4, 3.2, BACK + i * 0.37, BACK + i * 0.37 + 0.04, BARS)), ...[0.9, 2, 3.2].map((y) => block(BACK - 0.24, 0.06, y, y + 0.05, BACK - 0.2, BACK + inner * 0.45, BARS)),
    ...[0.62, 0.8].map((k) => block(BACK - 0.235, 0.03, 0.4, 2.3, BACK + inner * k, BACK + inner * k + 0.04, '#5f4a37')),
    // The frame that holds the letters on the roof.
    ...[12.85, 13.85].map((y) => block(PHARMACY.x, 6, y, y + 0.05, 0.34, 0.39, FRAME)), ...[-2.8, 0, 2.8].map((x) => block(PHARMACY.x + x, 0.06, TOP, 14.05, 0.39, 0.45, FRAME)),
  ];
  return solid.map((g) => g.rotateY(turn).translate(at[0], 0, at[1]));
}

/** The dark windows, as the shared boxes of glass that mirror the sky. Each is one flat pane, also on the curve. */
export function strandGlass(ground: Area['buildings'][number]): Box[] {
  const { turn, long, deep, spot } = strandFrame(strandPlot(ground));
  const { pieces, total } = frontLine(long, deep);
  const pharmacy = long - PHARMACY.x;
  const middle = long - ROUND + (ROUND * Math.PI) / 4;
  const pane = (start: number, end: number, low: number, high: number) => pieces.flatMap(({ p, dir, from, to }): Box[] => {
    const [a, b] = [Math.max(from, start), Math.min(to, end)];
    if (b - a < 0.01) return [];
    const s = (a + b) / 2 - from;
    const [x, z] = spot(p[0] + dir[0] * s - dir[1] * 0.02, p[1] + dir[1] * s + dir[0] * 0.02);
    return [{ at: [x, (low + high) / 2, z], size: [b - a, high - low, 0.06], turn: turn + Math.atan2(-dir[1], dir[0]), color: 0x3a464f, glass: true }];
  });
  const left = pharmacy - PHARMACY.wide / 2;
  return [
    ...pane(0.45, left - 0.45, 4.9, 6.4).map((box) => ({ ...box, size: [box.size[0], box.size[1], 0.2] as Box['size'] })),
    ...pane(left - 0.1, pharmacy + PHARMACY.wide / 2 + 0.3, 7.55, 10), ...pane(middle - 3.1, middle + 3.1, 8.05, 10), ...pane(middle + 4.9, total - 0.5, 7.55, 10),
  ];
}
