import { distToLine, insideAny, nearestOnSegment, type Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import type { Collider } from './collision.ts';

/** This close to the edge of a street counts as on it. */
const BESIDE = 3;
const SEARCH = 40;

/**
 * Where a click on the map puts the player: the same spot, if it is in a park or one can walk straight from it to the
 * nearest street, and that street otherwise. Closed yards have no way out, so nobody lands there.
 */
export function createLanding(area: Area, solids: readonly Pt[][], { isFree, move }: Collider): (wish: Pt) => Pt | null {
  const closed = insideAny([...solids, ...area.sea]);
  const open = insideAny([...area.greens, ...area.squares].map((g) => g.outer));
  const stands = (p: Pt) => isFree(p) && !closed(p);
  const onStreet = (p: Pt) => area.streets.some((s) => distToLine(p, s.line) < s.width / 2 + BESIDE);

  return (wish) => {
    let [start, best] = [wish, Infinity];
    for (const { line } of area.streets) {
      for (let i = 1; i < line.length; i++) {
        const q = nearestOnSegment(wish, line[i - 1]!, line[i]!);
        const gap = Math.hypot(q[0] - wish[0], q[1] - wish[1]);
        if (gap < best) [start, best] = [q, gap];
      }
    }
    if (stands(wish)) {
      if (open(wish)) return wish;
      const [x, z] = move(wish, [start[0] - wish[0], start[1] - wish[1]]);
      if (Math.hypot(x - start[0], z - start[1]) < 1) return wish;
    }
    // Something can stand on the street, so look around it in growing circles.
    for (let r = 0; r <= SEARCH; r += 0.5) {
      const count = Math.max(1, Math.ceil(r * 6));
      for (let i = 0; i < count; i++) {
        const t = (i / count) * Math.PI * 2;
        const p: Pt = [start[0] + Math.cos(t) * r, start[1] + Math.sin(t) * r];
        if (stands(p) && onStreet(p)) return p;
      }
    }
    return null;
  };
}

/** The turn around y that looks from one point to another. 0 looks north. */
export const yawTo = ([x, z]: Pt, [tx, tz]: Pt) => Math.atan2(x - tx, z - tz);
