export type Pt = [x: number, z: number];

export function ringArea(ring: readonly Pt[]): number {
  let sum = 0;
  ring.forEach(([x, z], i) => {
    const [nx, nz] = ring[(i + 1) % ring.length]!;
    sum += x * nz - nx * z;
  });
  return Math.abs(sum) / 2;
}

const side = (a: Pt, b: Pt, p: Pt) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);

function segmentsCross(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

export function selfIntersects(ring: readonly Pt[]): boolean {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (segmentsCross(ring[i]!, ring[i + 1]!, ring[j]!, ring[(j + 1) % n]!)) return true;
    }
  }
  return false;
}

export function inRing([x, z]: Pt, ring: readonly Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i]!;
    const [xj, zj] = ring[j]!;
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** Says whether a point is no farther than `margin` from the box around these points. Much quicker than looking at every edge. */
export function nearBox(points: readonly Pt[], margin = 0): (p: Pt) => boolean {
  let [x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, z] of points) [x0, x1, z0, z1] = [Math.min(x0, x), Math.max(x1, x), Math.min(z0, z), Math.max(z1, z)];
  return ([x, z]) => x >= x0 - margin && x <= x1 + margin && z >= z0 - margin && z <= z1 + margin;
}

const CELL = 10;
/** One number for a square of a grid. Quicker than text as a key. */
export const cellKey = (i: number, j: number) => i * 65536 + j;
/** Says whether a point is in any of these rings. It only looks at the rings in the point's square of a coarse grid. */
export function insideAny(rings: readonly (readonly Pt[])[]): (p: Pt) => boolean {
  const cells = new Map<number, (readonly Pt[])[]>();
  const cell = (n: number) => Math.floor(n / CELL);
  for (const ring of rings) {
    const [xs, zs] = [ring.map((p) => cell(p[0])), ring.map((p) => cell(p[1]))];
    for (let i = Math.min(...xs); i <= Math.max(...xs); i++) {
      for (let j = Math.min(...zs); j <= Math.max(...zs); j++) cells.set(cellKey(i, j), [...(cells.get(cellKey(i, j)) ?? []), ring]);
    }
  }
  return (p) => cells.get(cellKey(cell(p[0]), cell(p[1])))?.some((ring) => inRing(p, ring)) ?? false;
}

export function nearestOnSegment(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len2)) : 0;
  return [a[0] + t * dx, a[1] + t * dz];
}

export function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const [x, z] = nearestOnSegment(p, a, b);
  return Math.hypot(p[0] - x, p[1] - z);
}

export function distToLine(p: Pt, line: readonly Pt[]): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) best = Math.min(best, distToSegment(p, line[i - 1]!, line[i]!));
  return best;
}

export function ringCentroid(ring: readonly Pt[]): Pt {
  let sum = 0;
  let cx = 0;
  let cz = 0;
  ring.forEach(([x, z], i) => {
    const [nx, nz] = ring[(i + 1) % ring.length]!;
    const cross = x * nz - nx * z;
    sum += cross;
    cx += (x + nx) * cross;
    cz += (z + nz) * cross;
  });
  return sum ? [cx / (3 * sum), cz / (3 * sum)] : ring[0]!;
}

/** True when the areas overlap. Shapes that only touch don't count. */
export function ringsOverlap(a: readonly Pt[], b: readonly Pt[]): boolean {
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      if (segmentsCross(a[i]!, a[(i + 1) % a.length]!, b[j]!, b[(j + 1) % b.length]!)) return true;
    }
  }
  const inside = (p: Pt, ring: readonly Pt[]) =>
    inRing(p, ring) && distToLine(p, [...ring, ring[0]!]) > 1e-6;
  // Edge middles and centers catch shapes whose edges lie on top of each other.
  const probes = (ring: readonly Pt[]): Pt[] => [
    ...ring,
    ...ring.map(([x, z], i): Pt => {
      const [nx, nz] = ring[(i + 1) % ring.length]!;
      return [(x + nx) / 2, (z + nz) / 2];
    }),
    ringCentroid(ring),
  ];
  return probes(a).some((p) => inside(p, b)) || probes(b).some((p) => inside(p, a));
}

/** Shortest distance between a ring's area and a line. */
export function ringToLine(ring: readonly Pt[], line: readonly Pt[]): number {
  if (line.some((p) => inRing(p, ring))) return 0;
  const closed = [...ring, ring[0]!];
  for (let i = 1; i < closed.length; i++) {
    for (let j = 1; j < line.length; j++) {
      if (segmentsCross(closed[i - 1]!, closed[i]!, line[j - 1]!, line[j]!)) return 0;
    }
  }
  return Math.min(...ring.map((p) => distToLine(p, line)), ...line.map((p) => distToLine(p, closed)));
}
