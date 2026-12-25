import Flatbush from 'flatbush';
import { nearestOnSegment, type Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';

export const BODY_RADIUS = 0.35;
/** Shorter than the body radius, so one step can never jump over a wall. */
const MAX_STEP = 0.2;
const PUSHES = 4;
const EPS = 1e-4;

export type Collider = {
  /** Moves by the given amount, sliding along anything solid. */
  move: (from: Pt, delta: Pt) => Pt;
  isFree: (at: Pt) => boolean;
};

export function createCollider(area: Pick<Area, 'buildings' | 'sea' | 'bounds'>, solids: readonly Pt[][] = []): Collider {
  const rings = [...area.buildings.flatMap((b) => [b.outer, ...b.holes]), ...area.sea, ...solids];
  const edges = rings.flatMap((ring) => ring.map((a, i): [Pt, Pt] => [a, ring[(i + 1) % ring.length]!]));
  const index = edges.length ? new Flatbush(edges.length) : null;
  for (const [a, b] of edges) {
    index?.add(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]));
  }
  index?.finish();

  const { minX, maxX, minZ, maxZ } = area.bounds;
  const clamp = ([x, z]: Pt): Pt => [
    Math.min(maxX - BODY_RADIUS, Math.max(minX + BODY_RADIUS, x)),
    Math.min(maxZ - BODY_RADIUS, Math.max(minZ + BODY_RADIUS, z)),
  ];

  /** The nearest edge point closer than the body radius. */
  const touching = ([x, z]: Pt): { point: Pt; distance: number } | null => {
    let best: { point: Pt; distance: number } | null = null;
    for (const i of index?.search(x - BODY_RADIUS, z - BODY_RADIUS, x + BODY_RADIUS, z + BODY_RADIUS) ?? []) {
      const point = nearestOnSegment([x, z], ...edges[i]!);
      const distance = Math.hypot(x - point[0], z - point[1]);
      if (distance < BODY_RADIUS - EPS && distance < (best?.distance ?? Infinity)) best = { point, distance };
    }
    return best;
  };

  const isFree = (at: Pt) => {
    const [x, z] = clamp(at);
    return Math.hypot(x - at[0], z - at[1]) < EPS && !touching(at);
  };

  const step = (from: Pt, delta: Pt): Pt => {
    let at = clamp([from[0] + delta[0], from[1] + delta[1]]);
    for (let i = 0; i < PUSHES; i++) {
      const hit = touching(at);
      if (!hit) return at;
      if (hit.distance < 1e-9) return from;
      const push = BODY_RADIUS / hit.distance;
      at = clamp([
        hit.point[0] + (at[0] - hit.point[0]) * push,
        hit.point[1] + (at[1] - hit.point[1]) * push,
      ]);
    }
    // Wedged in a tight corner: stay put rather than risk ending up inside a wall.
    return touching(at) ? from : at;
  };

  return {
    isFree,
    move: (from, delta) => {
      const steps = Math.ceil(Math.hypot(...delta) / MAX_STEP);
      let at = from;
      for (let i = 0; i < steps; i++) at = step(at, [delta[0] / steps, delta[1] / steps]);
      return at;
    },
  };
}
