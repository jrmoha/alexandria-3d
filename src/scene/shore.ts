import { inRing, nearestOnSegment, type Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';

export type ShoreEdge = { a: Pt; b: Pt; length: number; toSea: Pt };

/** The edges of the sea that touch land, not the ones cut by the edge of the map. */
export function shoreEdges(area: Area): ShoreEdge[] {
  const { minX, maxX, minZ, maxZ } = area.bounds;
  const onEdge = ([x, z]: Pt) => [x - minX, x - maxX, z - minZ, z - maxZ].some((d) => Math.abs(d) < 0.02);
  return area.sea.flatMap((ring) =>
    ring.flatMap((a, i): ShoreEdge[] => {
      const b = ring[(i + 1) % ring.length]!;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if ((onEdge(a) && onEdge(b)) || length < 0.05) return [];
      const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      const probe: Pt = [(a[0] + b[0]) / 2 - uz * 0.1, (a[1] + b[1]) / 2 + ux * 0.1];
      const side = inRing(probe, ring) ? 1 : -1;
      return [{ a, b, length, toSea: [-uz * side, ux * side] }];
    }),
  );
}

const MAX_WIDTH = 30;

/** Paving between the sea wall and the nearest main road, as triangles facing up. */
export function promenade(area: Area): Pt[] {
  const roads = area.streets.filter((s) => s.kind === 'major');
  const toRoad = (p: Pt): Pt | null => {
    let best: { q: Pt; d: number } | null = null;
    for (const { line } of roads) {
      for (let i = 1; i < line.length; i++) {
        const q = nearestOnSegment(p, line[i - 1]!, line[i]!);
        const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
        if (d < (best?.d ?? MAX_WIDTH)) best = { q, d };
      }
    }
    return best?.q ?? null;
  };
  const triangle = (a: Pt, b: Pt, c: Pt): Pt[] => {
    const cross = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    return cross < 0 ? [a, b, c] : [a, c, b];
  };
  return shoreEdges(area).flatMap(({ a, b, length }) => {
    const pieces = Math.ceil(length / 3);
    const at = (k: number): Pt => [a[0] + ((b[0] - a[0]) * k) / pieces, a[1] + ((b[1] - a[1]) * k) / pieces];
    return Array.from({ length: pieces }, (_, k): Pt[] => {
      const [p, q] = [at(k), at(k + 1)];
      const [pr, qr] = [toRoad(p), toRoad(q)];
      return pr && qr ? [...triangle(p, q, qr), ...triangle(p, qr, pr)] : [];
    }).flat();
  });
}
