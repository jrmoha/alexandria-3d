import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { Pt } from '../../shared/geometry.ts';
import type { Slab } from '../sidewalks.ts';

/** Slabs as one shape: their tops, the sides away from the road, and the open ends. `along` holds meters along and across. */
export function slabGeometry(slabs: readonly Slab[]): BufferGeometry {
  const [position, normal, along]: [number[], number[], number[]] = [[], [], []];
  const face = (corners: [Pt, number, number, number][], n: [number, number, number]) => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [[x, z], y, s, w] = corners[i]!;
      position.push(x, y, z);
      normal.push(...n);
      along.push(s, w);
    }
  };
  for (const { near: [a, b], far: [d, c], s: [from, to], tops: [ta, tb], ends } of slabs) {
    const wide = (p: Pt, q: Pt) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    const [da, cb] = [wide(a, d), wide(b, c)];
    // Triangles are counterclockwise seen from outside, whichever side of the road this is.
    const flip = (b[0] - a[0]) * (d[1] + c[1] - a[1] - b[1]) - (b[1] - a[1]) * (d[0] + c[0] - a[0] - b[0]) > 0;
    const put = (corners: [Pt, number, number, number][], n: [number, number, number]) => face(flip ? corners.toReversed() : corners, n);
    put([[a, ta, from, 0], [b, tb, to, 0], [c, tb, to, cb], [d, ta, from, da]], [0, 1, 0]);
    const wall = (p: Pt, q: Pt, tp: number, tq: number, sp: number, sq: number, wp: number, wq: number) => {
      const length = wide(p, q);
      if (length < 0.01) return;
      const turn = flip ? 1 : -1;
      put([[p, tp, sp, wp], [q, tq, sq, wq], [q, 0, sq, wq], [p, 0, sp, wp]], [((q[1] - p[1]) / length) * turn, 0, (-(q[0] - p[0]) / length) * turn]);
    };
    wall(d, c, ta, tb, from, to, da, cb);
    if (ends[0]) wall(a, d, ta, ta, from, from, 0, da);
    if (ends[1]) wall(c, b, tb, tb, to, to, cb, 0);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  geometry.setAttribute('along', new Float32BufferAttribute(along, 2));
  return geometry;
}
