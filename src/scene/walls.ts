import { inRing, type Pt } from '../shared/geometry.ts';
import { hash } from '../shared/hash.ts';
import type { Area } from '../shared/schema.ts';

type Building = Area['buildings'][number];

const signedArea = (ring: readonly Pt[]) =>
  ring.reduce((sum, [x, z], i) => {
    const [nx, nz] = ring[(i + 1) % ring.length]!;
    return sum + x * nz - nx * z;
  }, 0) / 2;

/** Outer rings wound one way and holes the other, so one formula points every wall away from the solid part. */
export const wind = (ring: readonly Pt[], positive: boolean) =>
  signedArea(ring) > 0 === positive ? [...ring] : ring.toReversed();

export type Wall = { a: Pt; dir: Pt; normal: Pt; length: number; turn: number; open: boolean; seed: number };

/** A number for each wall, small enough to stay exact in a shader. */
export const wallSeed = (id: string, index: number) => (hash(`wall/${id}`) % 89) + index * 3;

/** Outer walls with their outward direction. `open` means no other building stands right in front. */
export function wallsOf(building: Building, others: readonly Building[]): Wall[] {
  const ring = wind(building.outer, true);
  return ring.flatMap((a, i): Wall[] => {
    const b = ring[(i + 1) % ring.length]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.5) return [];
    const dir: Pt = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const normal: Pt = [dir[1], -dir[0]];
    const open = [0.05, 0.35, 0.65, 0.95].every((t) =>
      [0.4, 1.4].every((d) => {
        const p: Pt = [a[0] + dir[0] * length * t + normal[0] * d, a[1] + dir[1] * length * t + normal[1] * d];
        return !others.some((o) => inRing(p, o.outer));
      }),
    );
    return [{ a, dir, normal, length, turn: Math.atan2(normal[0], normal[1]), open, seed: wallSeed(building.id, i) }];
  });
}

/** Whether a window is shuttered: 0 to 10, the same here and in the wall shader. */
export const windowState = (bay: number, floor: number, seed: number) =>
  (bay * 7 + floor * floor * 3 + seed * 5 + bay * floor) % 11;

/** Shares of an arc. The wide middle piece has room for a window. */
const ARC = [0, 0.22, 0.78, 1];

/** The same building with its sharp corners rounded off. The curve stays inside the real outline. */
export function rounded(building: Building, radius: number): Building {
  const ring = wind(building.outer, true);
  const outer = ring.flatMap((p, i): Pt[] => {
    const before = ring.at(i - 1)!;
    const after = ring[(i + 1) % ring.length]!;
    const back = Math.hypot(before[0] - p[0], before[1] - p[1]);
    const next = Math.hypot(after[0] - p[0], after[1] - p[1]);
    const u: Pt = [(before[0] - p[0]) / back, (before[1] - p[1]) / back];
    const v: Pt = [(after[0] - p[0]) / next, (after[1] - p[1]) / next];
    const convex = u[1] * v[0] - u[0] * v[1] > 0;
    const angle = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));
    const cut = radius / Math.tan(angle / 2);
    if (!convex || angle > 2.3 || angle < 0.9 || Math.min(back, next) < cut * 2.2) return [p];
    const middle: Pt = [u[0] + v[0], u[1] + v[1]];
    const reach = radius / Math.sin(angle / 2) / Math.hypot(...middle);
    const center: Pt = [p[0] + middle[0] * reach, p[1] + middle[1] * reach];
    const from = Math.atan2(p[1] + u[1] * cut - center[1], p[0] + u[0] * cut - center[0]);
    const to = Math.atan2(p[1] + v[1] * cut - center[1], p[0] + v[0] * cut - center[0]);
    const sweep = Math.atan2(Math.sin(to - from), Math.cos(to - from));
    return ARC.map((t): Pt => [center[0] + Math.cos(from + sweep * t) * radius, center[1] + Math.sin(from + sweep * t) * radius]);
  });
  return { ...building, outer };
}
