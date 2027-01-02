import type { Pt } from '../shared/geometry.ts';
import { hash } from '../shared/hash.ts';
import type { Area } from '../shared/schema.ts';
import { AMIR } from './amirPlace.ts';
import { wallsOf } from './walls.ts';
import { hasOwnShape } from './worshipPlace.ts';

type Spot = [x: number, y: number, z: number];
const EVERY = 17;
const REACH = 13;
const PIECES = 8;

/** Where a ray from `from` first meets a wall, if it does within reach. */
function wallAhead(from: Pt, dir: Pt, walls: readonly [Pt, Pt, number][]) {
  let best: { distance: number; height: number } | null = null;
  for (const [a, b, height] of walls) {
    const [ex, ez] = [b[0] - a[0], b[1] - a[1]];
    const cross = dir[0] * ez - dir[1] * ex;
    if (Math.abs(cross) < 1e-9) continue;
    const [ox, oz] = [a[0] - from[0], a[1] - from[1]];
    const distance = (ox * ez - oz * ex) / cross;
    const along = (ox * dir[1] - oz * dir[0]) / cross;
    if (distance > 0 && distance < REACH && along >= 0 && along <= 1 && distance < (best?.distance ?? Infinity)) best = { distance, height };
  }
  return best;
}

/** Cables hanging between facing buildings, as pairs of points. Decoration, see docs/decisions/002-decorative-detail.md. */
export function cables(area: Area): Spot[] {
  // Nothing hangs from the cathedral or the synagogue, or in front of Amir Cinema's board, so they count as too low.
  const walls = area.buildings.flatMap((b) => wallsOf(b, []).map(({ a, dir, normal, length }): [Pt, Pt, number] =>
    [a, [a[0] + dir[0] * length, a[1] + dir[1] * length], hasOwnShape(b.id) || (b.id === AMIR && normal[1] < -0.8) ? 0 : b.height]));
  const points: Spot[] = [];
  for (const { id, line, kind } of area.streets) {
    if (kind === 'foot') continue;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dir: Pt = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      for (let d = EVERY / 2; d < length; d += EVERY) {
        const dice = hash(`${id}/${i}/${d}`);
        const lean = ((dice % 100) / 100 - 0.5) * 0.9;
        const from: Pt = [a[0] + dir[0] * d, a[1] + dir[1] * d];
        const across: Pt = [-dir[1] + dir[0] * lean, dir[0] + dir[1] * lean];
        const size = Math.hypot(...across);
        const ray: Pt = [across[0] / size, across[1] / size];
        const [left, right] = [wallAhead(from, ray, walls), wallAhead(from, [-ray[0], -ray[1]], walls)];
        if (!left || !right || Math.min(left.height, right.height) < 9) continue;
        const y = 6.6 + ((dice >>> 8) % 20) / 10;
        for (let k = 0; k < 1 + ((dice >>> 16) % 3); k++) {
          const at = (t: number): Spot => {
            const s = left.distance + (-right.distance - left.distance) * t;
            return [from[0] + ray[0] * s + dir[0] * k * 0.25, y + k * 0.3 + (t - 0.5) * 0.8 - (0.6 + k * 0.25) * 4 * t * (1 - t), from[1] + ray[1] * s + dir[1] * k * 0.25];
          };
          for (let p = 0; p < PIECES; p++) points.push(at(p / PIECES), at((p + 1) / PIECES));
        }
      }
    }
  }
  return points;
}
