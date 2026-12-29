import { type BufferGeometry, CylinderGeometry } from 'three';
import { block } from './geometry/arches.ts';
import { painted } from './geometry/painted.ts';
import { GATE_PARTS, STAIRS } from './medicinePlace.ts';

// Read from the photos listed in docs/reference/buildings.md. Heights are estimates.
type Pieces = BufferGeometry[];
const [GREY, SHADE, CREAM, BRICK, IRON] = ['#a7abac', '#8d9293', '#ddd3bb', '#9c5f49', '#1f2122'];
const every = <T,>(count: number, make: (i: number) => T) => Array.from({ length: count }, (_, i) => make(i));

/** Where the four lines of the name go: height, letter size. The front of the canopy is at `SIGN_Z`. */
export const SIGN_Z = 2.25;
export const SIGN_LINES = [
  ['جامعة الإسكندرية', 7.15, 0.72], ['Alexandria University', 6.4, 0.62], ['كلية الطب', 5.6, 0.72], ['Faculty of Medicine', 4.85, 0.62],
] as const;

/** The gate: a deep grey canopy on two thick pillars, open iron doors, the guard's booth and a brick wall. */
export function gate(): Pieces {
  const { open, pillar, booth, wall } = GATE_PARTS;
  const [middle, wide] = [(booth[0] + booth[1]) / 2, booth[1] - booth[0]];
  const long = wall[1] - wall[0];
  return [
    block(-0.9, 12.6, 4.4, 8, -1.8, 2.2, GREY), block(-0.9, 12.7, 4.2, 4.4, -1.9, 2.3, SHADE),
    ...[-1, 1].flatMap((s) => [
      block(s * (open + pillar / 2), pillar, 0, 4.2, -1.4, 1.8, GREY), block(s * (open + pillar / 2), pillar + 0.1, 0, 0.4, -1.45, 1.85, SHADE),
      // Doors folded back along the road.
      block(s * (open - 0.05), 0.06, 0.15, 0.25, -3.6, -1.4, IRON), block(s * (open - 0.05), 0.06, 2.4, 2.5, -3.6, -1.4, IRON),
      ...every(9, (i) => block(s * (open - 0.05), 0.04, 0.15, 2.7, -3.55 + i * 0.26, -3.51 + i * 0.26, IRON)),
    ]),
    // The two round crests beside the name.
    ...[-6.1, 4.4].map((x) => painted(new CylinderGeometry(0.62, 0.62, 0.08, 20).rotateX(Math.PI / 2).translate(x, 6.9, 2.24), '#6d4a3c')),
    block(middle, wide, 0, 3.1, -1, 1.6, CREAM), block(middle, wide + 0.06, 0, 0.9, -1.03, 1.63, BRICK), block(middle, wide + 0.3, 3.1, 3.25, -1.15, 1.75, SHADE),
    block(middle, 1.5, 1.35, 2.3, 1.5, 1.66, '#39434a'),
    block((wall[0] + wall[1]) / 2, long, 0, 2.6, -0.2, 0.2, BRICK), block((wall[0] + wall[1]) / 2, long + 0.1, 2.6, 2.72, -0.26, 0.26, CREAM),
  ];
}

/** The round brick stair tower, a little higher than the block it belongs to, with thin grooves all around. */
export function stairs(height: number): Pieces {
  const top = height + 3.5;
  const rings = Math.floor(top / 1.1);
  const drum = (r: number, low: number, high: number, hex: string) => painted(new CylinderGeometry(r, r, high - low, 28).translate(0, (low + high) / 2, 0), hex);
  return [drum(STAIRS.radius, 0, top, '#b5835f'), ...every(rings, (i) => drum(STAIRS.radius + 0.03, (i + 1) * 1.1 - 0.05, (i + 1) * 1.1, '#8f6245')), drum(STAIRS.radius + 0.08, top, top + 0.25, '#cbb696')];
}
