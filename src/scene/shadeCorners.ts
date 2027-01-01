import type { Pt } from '../shared/geometry.ts';
import type { Wall } from './walls.ts';

/** The shade strips of two walls leave a wedge open at an outside corner. These triangles fill it, each with the corner first. */
export function shadeCorners(walls: readonly Wall[], out: number): [Pt, Pt, Pt][] {
  return walls.flatMap(({ a, dir, normal, length }, i) => {
    const next = walls[(i + 1) % walls.length]!;
    const corner: Pt = [a[0] + dir[0] * length, a[1] + dir[1] * length];
    const outside = next.dir[0] * normal[0] + next.dir[1] * normal[1] < 0;
    if (!outside || Math.hypot(next.a[0] - corner[0], next.a[1] - corner[1]) > 0.01) return [];
    const from = Math.atan2(normal[1], normal[0]);
    const turn = Math.acos(Math.max(-1, Math.min(1, normal[0] * next.normal[0] + normal[1] * next.normal[1])));
    const count = Math.ceil(turn / 0.4);
    const rim = Array.from({ length: count + 1 }, (_, k): Pt => {
      const angle = from + (turn * k) / count;
      return [corner[0] + Math.cos(angle) * out, corner[1] + Math.sin(angle) * out];
    });
    return rim.slice(1).map((p, k): [Pt, Pt, Pt] => [corner, p, rim[k]!]);
  });
}
