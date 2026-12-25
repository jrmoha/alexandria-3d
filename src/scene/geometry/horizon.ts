import type { Pt } from '../../shared/geometry.ts';
import type { Area } from '../../shared/schema.ts';

/** Stretches the sea past the area edge, so it reaches the horizon. The part inside doesn't change. */
export function extendSea(ring: readonly Pt[], b: Area['bounds'], reach: number): Pt[] {
  const near = (v: number, w: number) => Math.abs(v - w) < 0.02;
  const push = ([x, z]: Pt): Pt => [
    near(x, b.minX) ? x - reach : near(x, b.maxX) ? x + reach : x,
    near(z, b.minZ) ? z - reach : near(z, b.maxZ) ? z + reach : z,
  ];
  const onEdge = (p: Pt) => push(p).some((v, i) => v !== p[i]);
  return ring.flatMap((p, i): Pt[] => {
    if (!onEdge(p)) return [p];
    if (!onEdge(ring.at(i - 1)!)) return [p, push(p)];
    if (!onEdge(ring[(i + 1) % ring.length]!)) return [push(p), p];
    return [push(p)];
  });
}
