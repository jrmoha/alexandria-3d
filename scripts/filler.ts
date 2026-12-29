import {
  distToLine, inRing, type Pt, ringArea, ringsOverlap, ringToLine,
} from '../src/shared/geometry.ts';
import { hash, pick } from '../src/shared/hash.ts';
import type { Bounds } from '../src/shared/projection.ts';
import type { Area } from '../src/shared/schema.ts';
import { generatedHeight, wallColor } from './style.ts';

/** Everything generated shapes must stay away from. */
export type KeepClear = {
  bounds: Bounds;
  rings: Pt[][];
  corridors: { line: Pt[]; halfWidth: number }[];
  points: { at: Pt; radius: number }[];
  sea: Pt[][];
  coast: Pt[][];
};
type Street = Area['streets'][number];

const SIDEWALK = 1.5;
const COAST_GAP = 40;
const NEIGHBOR_GAP = 0.2;

const inside = ([x, z]: Pt, b: Bounds) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;

const boxes = new WeakMap<readonly Pt[], Bounds>();
function boxOf(points: readonly Pt[]): Bounds {
  const known = boxes.get(points);
  if (known) return known;
  const xs = points.map((p) => p[0]);
  const zs = points.map((p) => p[1]);
  const box = { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  boxes.set(points, box);
  return box;
}
/** Cheap test: shapes whose boxes are farther apart than this don't need the exact one. */
export function boxesWithin(a: readonly Pt[], b: readonly Pt[], distance: number): boolean {
  const [p, q] = [boxOf(a), boxOf(b)];
  return p.minX - q.maxX <= distance && q.minX - p.maxX <= distance && p.minZ - q.maxZ <= distance && q.minZ - p.maxZ <= distance;
}

export function isFree(ring: Pt[], keep: KeepClear): boolean {
  const overlaps = (other: Pt[]) => boxesWithin(ring, other, 0) && ringsOverlap(ring, other);
  return (
    ring.every((p) => inside(p, keep.bounds)) &&
    !keep.sea.some(overlaps) &&
    keep.coast.every((c) => !boxesWithin(ring, c, COAST_GAP) || ringToLine(ring, c) > COAST_GAP) &&
    keep.points.every(({ at, radius }) => !inRing(at, ring) && distToLine(at, [...ring, ring[0]!]) > radius) &&
    keep.corridors.every((c) => !boxesWithin(ring, c.line, c.halfWidth) || ringToLine(ring, c.line) > c.halfWidth) &&
    !keep.rings.some(overlaps)
  );
}

/** Rows of plain buildings along streets, wherever the land is empty. */
export function fillBuildings(streets: readonly Street[], keep: KeepClear): Area['buildings'] {
  const placed: Area['buildings'] = [];
  // Short pieces of road have small boxes, so most of them are ruled out at once.
  const corridors = keep.corridors.flatMap(({ line, halfWidth }) => line.slice(1).map((b, i) => ({ line: [line[i]!, b], halfWidth })));
  const rings = [...keep.rings];
  for (const street of streets) {
    const setback = street.width / 2 + SIDEWALK + 0.01;
    for (let i = 1; i < street.line.length; i++) {
      const [a, b] = [street.line[i - 1]!, street.line[i]!];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      // Only what lies near this piece of street matters: no plot reaches farther than its width, its depth and the setback.
      const reach = 40;
      const piece = [a, b];
      const near: KeepClear = {
        ...keep,
        corridors: corridors.filter((c) => boxesWithin(piece, c.line, reach + c.halfWidth)),
        rings: rings.filter((r) => boxesWithin(piece, r, reach)),
      };
      for (const side of [1, -1]) {
        const at = (along: number, out: number): Pt => [
          a[0] + ux * along - uz * out * side,
          a[1] + uz * along + ux * out * side,
        ];
        let along = 0;
        while (along < length) {
          const id = `gen/${street.id}/${i}/${side > 0 ? 'r' : 'l'}/${Math.round(along)}`;
          const width = pick(id, 'width', 12, 20);
          const depth = pick(id, 'depth', 12, 18);
          const ring = [[width, depth], [width, 10], [12, depth], [12, 10]]
            .map(([w = 0, d = 0]) => [
              at(along, setback), at(along + w, setback), at(along + w, setback + d), at(along, setback + d),
            ])
            .find((r) => isFree(r, near));
          if (!ring) {
            along += 2;
            continue;
          }
          placed.push({
            id, outer: ring, holes: [], height: generatedHeight(id), heightSource: 'generated', color: wallColor(id),
          });
          rings.push(ring);
          near.rings.push(ring);
          along += Math.hypot(ring[1]![0] - ring[0]![0], ring[1]![1] - ring[0]![1]) + NEIGHBOR_GAP;
        }
      }
    }
  }
  return placed;
}

const ROW_SPACING = 9;
/** Behind the sidewalk of a road, from its edge. */
const ROW_OUT = 3;
const GROUP_SPACING = 12;
/** Room for the crown of a tree beside a wall. */
const CROWN = 3;

/** Trees on the grounds of a campus or a school: along the roads there, and a few in the open. `trees` are already placed. */
export function placeYardTrees(yards: readonly Pt[][], streets: readonly Street[], keep: KeepClear, trees: readonly Pt[]): Pt[] {
  const placed: Pt[] = [];
  const walls = keep.rings.map((r) => [...r, r[0]!]);
  const free = (p: Pt) =>
    inside(p, keep.bounds) &&
    yards.some((y) => inRing(p, y) && distToLine(p, [...y, y[0]!]) > 1.5) &&
    keep.points.every(({ at, radius }) => Math.hypot(p[0] - at[0], p[1] - at[1]) > radius) &&
    streets.every((s) => distToLine(p, s.line) > s.width / 2 + ROW_OUT - 0.4) &&
    walls.every((w) => !inRing(p, w) && distToLine(p, w) > CROWN) &&
    [...trees, ...placed].every((t) => Math.hypot(p[0] - t[0], p[1] - t[1]) > 6);
  const nudge = (key: string) => ((hash(key) % 1000) / 1000 - 0.5) * 2;

  for (const { id, line, width } of streets) {
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      for (let d = ROW_SPACING / 2, k = 0; d < length; d += ROW_SPACING, k++) {
        for (const side of [1, -1]) {
          const key = `row/${id}/${i}/${k}/${side}`;
          if (pick(key, 'gap', 0, 5) === 0) continue;
          const [along, out] = [d + nudge(`${key}/a`), (width / 2 + ROW_OUT + Math.abs(nudge(`${key}/o`)) * 0.5) * side];
          const p: Pt = [a[0] + ux * along - uz * out, a[1] + uz * along + ux * out];
          if (free(p)) placed.push(p);
        }
      }
    }
  }
  for (const yard of yards) {
    const [xs, zs] = [yard.map((p) => p[0]), yard.map((p) => p[1])];
    for (let gx = Math.floor(Math.min(...xs) / GROUP_SPACING); gx * GROUP_SPACING < Math.max(...xs); gx++) {
      for (let gz = Math.floor(Math.min(...zs) / GROUP_SPACING); gz * GROUP_SPACING < Math.max(...zs); gz++) {
        const key = `yard/${gx}/${gz}`;
        if (pick(key, 'stands', 0, 9) > 3) continue;
        const p: Pt = [(gx + 0.5 + nudge(`${key}/x`) * 0.3) * GROUP_SPACING, (gz + 0.5 + nudge(`${key}/z`) * 0.3) * GROUP_SPACING];
        if (free(p)) placed.push(p);
      }
    }
  }
  return placed;
}

const PARK_SPACING = 8;
const PALM_SPACING = 12;

/** Trees inside gardens, and a row of palms on the sea side of the Corniche. */
export function placeTrees(greens: readonly Pt[][], corniche: readonly Street[], keep: KeepClear): Pt[] {
  const trees: Pt[] = [];
  const free = (p: Pt) =>
    inside(p, keep.bounds) &&
    !keep.sea.some((s) => inRing(p, s)) &&
    keep.coast.every((c) => distToLine(p, c) > 2) &&
    keep.points.every(({ at, radius }) => Math.hypot(p[0] - at[0], p[1] - at[1]) > radius) &&
    keep.corridors.every((c) => distToLine(p, c.line) > c.halfWidth) &&
    !keep.rings.some((r) => inRing(p, r)) &&
    trees.every((t) => Math.hypot(p[0] - t[0], p[1] - t[1]) > 4);

  for (const ring of greens.filter((r) => ringArea(r) > 30)) {
    const xs = ring.map((p) => p[0]);
    const zs = ring.map((p) => p[1]);
    const border = [...ring, ring[0]!];
    for (let gx = Math.floor(Math.min(...xs) / PARK_SPACING); gx * PARK_SPACING < Math.max(...xs); gx++) {
      for (let gz = Math.floor(Math.min(...zs) / PARK_SPACING); gz * PARK_SPACING < Math.max(...zs); gz++) {
        const seed = `tree/${gx}/${gz}`;
        const p: Pt = [
          (gx + 0.2 + (0.6 * (hash(`${seed}/x`) % 1000)) / 1000) * PARK_SPACING,
          (gz + 0.2 + (0.6 * (hash(`${seed}/z`) % 1000)) / 1000) * PARK_SPACING,
        ];
        if (inRing(p, ring) && distToLine(p, border) > 1 && free(p)) trees.push(p);
      }
    }
  }
  const toCoast = (p: Pt) => Math.min(...keep.coast.map((c) => distToLine(p, c)));
  for (const { line, width } of corniche) {
    let next = PALM_SPACING / 2;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      for (; next < length; next += PALM_SPACING) {
        const out = width / 2 + 2;
        const [p, q] = [1, -1].map((s): Pt => [a[0] + ux * next - uz * out * s, a[1] + uz * next + ux * out * s]);
        const seaSide = toCoast(p!) < toCoast(q!) ? p! : q!;
        if (free(seaSide)) trees.push(seaSide);
      }
      next -= length;
    }
  }
  return trees;
}
