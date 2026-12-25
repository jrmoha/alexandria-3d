import { clipRing } from '../../shared/clip.ts';
import { distToSegment, type Pt } from '../../shared/geometry.ts';
import type { Area } from '../../shared/schema.ts';
import { triangulate } from './flat.ts';

type Bounds = Area['bounds'];
const EDGE = 0.02;
const near = (v: number, w: number) => Math.abs(v - w) < EDGE;
const onEdge = ([x, z]: Pt, b: Bounds) => near(x, b.minX) || near(x, b.maxX) || near(z, b.minZ) || near(z, b.maxZ);

/**
 * Stretches the sea past the area edge, so it reaches the horizon.
 * The coast carries on in the direction it had at the edge. The part inside doesn't change.
 */
export function extendSea(ring: readonly Pt[], b: Bounds, reach: number): Pt[] {
  const corner = ([x, z]: Pt): Pt => [
    near(x, b.minX) ? x - reach : near(x, b.maxX) ? x + reach : x,
    near(z, b.minZ) ? z - reach : near(z, b.maxZ) ? z + reach : z,
  ];
  const onward = (from: Pt, p: Pt): Pt => {
    const length = Math.hypot(p[0] - from[0], p[1] - from[1]);
    return [p[0] + ((p[0] - from[0]) / length) * reach, p[1] + ((p[1] - from[1]) / length) * reach];
  };
  return ring.flatMap((p, i): Pt[] => {
    if (!onEdge(p, b)) return [p];
    const before = ring.at(i - 1)!;
    const after = ring[(i + 1) % ring.length]!;
    if (!onEdge(before, b)) return [p, onward(before, p)];
    if (!onEdge(after, b)) return [onward(after, p), p];
    return [corner(p)];
  });
}

const CELL = 6;
const MARGIN = 220;
const SHORE_FADE = 25;
const OUTER_FADE = 60;

/** Triangles for the waves. `calm` is 0 at the shore and the outer rim, and 1 in open water. */
export function waveGrid(ring: readonly Pt[], b: Bounds): { points: Pt[]; calm: number[] } {
  const sea = extendSea(ring, b, MARGIN);
  const inside = ([x, z]: Pt) => x >= b.minX - EDGE && x <= b.maxX + EDGE && z >= b.minZ - EDGE && z <= b.maxZ + EDGE;
  const edges = sea.map((p, i) => {
    const q = sea[(i + 1) % sea.length]!;
    return { p, q, fade: inside(p) || inside(q) ? SHORE_FADE : OUTER_FADE };
  });
  const xs = sea.map((p) => p[0]);
  const zs = sea.map((p) => p[1]);
  const points: Pt[] = [];
  for (let x = Math.floor(Math.min(...xs) / CELL) * CELL; x < Math.max(...xs); x += CELL) {
    for (let z = Math.floor(Math.min(...zs) / CELL) * CELL; z < Math.max(...zs); z += CELL) {
      const outer = clipRing(sea, { minX: x, maxX: x + CELL, minZ: z, maxZ: z + CELL });
      if (outer.length) points.push(...triangulate({ outer, holes: [] }));
    }
  }
  const calm = points.map((p) => Math.min(1, ...edges.map((e) => distToSegment(p, e.p, e.q) / e.fade)));
  return { points, calm };
}
