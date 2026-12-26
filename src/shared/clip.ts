import type { Pt } from './geometry.ts';
import type { Bounds } from './projection.ts';

const same = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;

function clipSegment([ax, az]: Pt, [bx, bz]: Pt, b: Bounds): [Pt, Pt] | null {
  const dx = bx - ax;
  const dz = bz - az;
  let t0 = 0;
  let t1 = 1;
  for (const [p, q] of [[-dx, ax - b.minX], [dx, b.maxX - ax], [-dz, az - b.minZ], [dz, b.maxZ - az]] as const) {
    if (p === 0) {
      if (q < 0) return null;
    } else if (p < 0) t0 = Math.max(t0, q / p);
    else t1 = Math.min(t1, q / p);
  }
  if (t0 >= t1) return null;
  return [
    t0 === 0 ? [ax, az] : [ax + t0 * dx, az + t0 * dz],
    t1 === 1 ? [bx, bz] : [ax + t1 * dx, az + t1 * dz],
  ];
}

/** The parts of a line inside the bounds, keeping its direction. */
export function clipLine(line: readonly Pt[], bounds: Bounds): Pt[][] {
  const parts: Pt[][] = [];
  for (let i = 1; i < line.length; i++) {
    const seg = clipSegment(line[i - 1]!, line[i]!, bounds);
    if (!seg || same(seg[0], seg[1])) continue;
    const last = parts.at(-1);
    if (last && same(last.at(-1)!, seg[0])) last.push(seg[1]);
    else parts.push(seg);
  }
  return parts;
}

/** Sutherland-Hodgman. Returns [] when nothing is left inside. */
export function clipRing(ring: readonly Pt[], b: Bounds): Pt[] {
  let out = [...ring];
  for (const [axis, limit, sign] of [[0, b.minX, 1], [0, b.maxX, -1], [1, b.minZ, 1], [1, b.maxZ, -1]] as const) {
    const input = out;
    out = [];
    const inside = (p: Pt) => (p[axis] - limit) * sign >= 0;
    input.forEach((cur, i) => {
      const prev = input.at(i - 1)!;
      if (inside(cur) !== inside(prev)) {
        const t = (limit - prev[axis]) / (cur[axis] - prev[axis]);
        const hit: Pt = [prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])];
        hit[axis] = limit;
        out.push(hit);
      }
      if (inside(cur)) out.push(cur);
    });
  }
  const clean = out.filter((p, i) => !same(p, out.at(i - 1)!));
  return clean.length >= 3 ? clean : [];
}

/**
 * Sea polygons from OSM coastlines, which have water on their right.
 * From where a coastline leaves the box, follow the border clockwise on the map
 * (which keeps the water on the right) to where the next one enters.
 */
export function closeSea(coastlines: readonly (readonly Pt[])[], b: Bounds): Pt[][] {
  const w = b.maxX - b.minX;
  const h = b.maxZ - b.minZ;
  const loop = 2 * (w + h);
  /** Distance along the border, clockwise from the north-west corner. */
  const along = ([x, z]: Pt): number => {
    const eps = 1e-6;
    if (Math.abs(z - b.minZ) < eps) return x - b.minX;
    if (Math.abs(x - b.maxX) < eps) return w + z - b.minZ;
    if (Math.abs(z - b.maxZ) < eps) return w + h + b.maxX - x;
    if (Math.abs(x - b.minX) < eps) return (2 * w + h + b.maxZ - z) % loop;
    throw new Error(`Coastline ends inside the area at ${x.toFixed(1)}, ${z.toFixed(1)}`);
  };
  const corners: [number, Pt][] = [
    [0, [b.minX, b.minZ]],
    [w, [b.maxX, b.minZ]],
    [w + h, [b.maxX, b.maxZ]],
    [2 * w + h, [b.minX, b.maxZ]],
  ];
  const parts = coastlines.flatMap((c) => clipLine(c, b)).map((line) => ({
    line, enter: along(line[0]!), leave: along(line.at(-1)!),
  }));
  const ahead = (from: number, to: number) => (to - from + loop) % loop;
  const rings: Pt[][] = [];
  const left = new Set(parts);
  for (const start of parts) {
    if (!left.has(start)) continue;
    const ring: Pt[] = [];
    let cur = start;
    do {
      left.delete(cur);
      ring.push(...cur.line);
      const { leave } = cur;
      const next = parts.reduce((a, c) => (ahead(leave, c.enter) < ahead(leave, a.enter) ? c : a));
      ring.push(
        ...corners
          .filter(([at]) => ahead(leave, at) > 0 && ahead(leave, at) < ahead(leave, next.enter))
          .toSorted((p, q) => ahead(leave, p[0]) - ahead(leave, q[0]))
          .map(([, p]) => p),
      );
      cur = next;
    } while (cur !== start);
    rings.push(ring);
  }
  return rings;
}

/** The part of a ring on the far side of a straight line: where p · normal is at least `from`. */
export function cutRing(ring: readonly Pt[], normal: Pt, from: number): Pt[] {
  const past = (p: Pt) => p[0] * normal[0] + p[1] * normal[1] - from;
  return ring.flatMap((a, i): Pt[] => {
    const b = ring[(i + 1) % ring.length]!;
    const [da, db] = [past(a), past(b)];
    const kept: Pt[] = da >= 0 ? [a] : [];
    if (da >= 0 !== db >= 0) {
      const t = da / (da - db);
      kept.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    return kept;
  });
}
