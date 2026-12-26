import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { type Wall, wallsOf, wind } from './walls.ts';

type Building = Area['buildings'][number];

/** Cinema Rio is only a point in OSM, so it stands on a generated plot. */
export const RIO = 'gen/way/1050790097/1/l/8';
export const RIO_PLACE = 'node/9656178642';
/** How far the round front curves back at its two ends, and the height of the walls without the stepped top. */
const BACK = 2.6;
export const RIO_WALL = 16.5;
const PIECES = 14;

/** The entrance is on Al Horeya Road, to the north. */
const roadWall = (building: Building): Wall => wallsOf(building, []).reduce((best, w) => (w.normal[1] < best.normal[1] ? w : best));

/** The curve of the front: its middle on the street side, its radius, and the angle it covers to each side. */
export function rioFront(building: Building) {
  const { a, dir, length, turn } = roadWall(building);
  const half = length / 2;
  const radius = (half * half + BACK * BACK) / (2 * BACK);
  return { at: [a[0] + dir[0] * half, a[1] + dir[1] * half] as Pt, turn, radius, angle: Math.asin(half / radius) };
}

/** The plot with its street side bent into a curve. It stays inside the plot. */
export function rioBuilding(building: Building): Building {
  const wall = roadWall(building);
  const { radius, angle } = rioFront(building);
  const ring = wind(building.outer, true);
  const curve = Array.from({ length: PIECES + 1 }, (_, i): Pt => {
    const t = angle * ((2 * i) / PIECES - 1);
    const [along, out] = [wall.length / 2 + Math.sin(t) * radius, (Math.cos(t) - 1) * radius];
    return [wall.a[0] + wall.dir[0] * along + wall.normal[0] * out, wall.a[1] + wall.dir[1] * along + wall.normal[1] * out];
  });
  const start = ring.indexOf(wall.a);
  const next = (start + 1) % ring.length;
  return { ...building, height: RIO_WALL, outer: ring.flatMap((p, i) => (i === start ? curve : i === next ? [] : [p])) };
}
