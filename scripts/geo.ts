export type Pt = [x: number, z: number];

export const BOX = { south: 31.198, west: 29.897, north: 31.2025, east: 29.9025 };
const ORIGIN = { lat: 31.2003, lon: 29.8998 };
const M_PER_DEG = 111_320;

/** Meters from the origin: x east, z south. */
export const project = ([lon = 0, lat = 0]: number[]): Pt => [
  (lon - ORIGIN.lon) * M_PER_DEG * Math.cos((ORIGIN.lat * Math.PI) / 180),
  -(lat - ORIGIN.lat) * M_PER_DEG,
];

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

export function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const len2 = dx * dx + dz * dz;
  const t = len2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len2)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
}

export function distToLine(p: Pt, line: readonly Pt[]): number {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) best = Math.min(best, distToSegment(p, line[i - 1]!, line[i]!));
  return best;
}
