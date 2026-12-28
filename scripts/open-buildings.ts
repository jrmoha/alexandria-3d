import { z } from 'zod';
import { clipRing, cutRing } from '../src/shared/clip.ts';
import { type Pt, ringArea, ringsOverlap, ringToLine, selfIntersects } from '../src/shared/geometry.ts';
import { project } from '../src/shared/projection.ts';
import { boxesWithin, isFree, type KeepClear } from './filler.ts';

export const outlinesSchema = z.strictObject({
  source: z.string(),
  outlines: z.array(z.strictObject({
    id: z.string().min(1), confidence: z.number().min(0).max(1), ring: z.array(z.tuple([z.number(), z.number()])).min(3),
  })),
});
export type Outlines = z.infer<typeof outlinesSchema>;

/** Google's outlines sit about 6 m east and 2 m south of OSM here. This is the move that makes the two overlap most. */
const SHIFT: Pt = [-6, -2];
const SMALLEST = 30;
/** Larger ones are often several buildings drawn as one. */
const LARGEST = 1000;
/** Less than this share left after cutting means the outline mostly stood on something else. */
const KEEP = 0.6;
/** 1 is a circle, 0.79 a square and about 0.35 a strip seven times as long as it is wide. */
const COMPACT = 0.35;
/** Room between an outline and what it was cut back to, so that rounding can't bring them together. */
const GAP = 0.02;

const perimeter = (ring: readonly Pt[]) => ring.reduce((sum, p, i) => {
  const q = ring[(i + 1) % ring.length]!;
  return sum + Math.hypot(q[0] - p[0], q[1] - p[1]);
}, 0);

/** The unit normal of a segment, or null when it has no length. */
function normalOf(a: Pt, b: Pt): Pt | null {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return length < 1e-6 ? null : [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
}

const largest = (rings: Pt[][]) => rings.reduce((a, b) => (ringArea(b) > ringArea(a) ? b : a), []);

/** Cuts a ring back to the edge of a street, on the side where most of it stands. */
function cutToStreet(ring: Pt[], line: readonly Pt[], halfWidth: number): Pt[] {
  let left = ring;
  for (let i = 1; i < line.length && left.length; i++) {
    const piece = [line[i - 1]!, line[i]!];
    const n = normalOf(piece[0]!, piece[1]!);
    if (!n || ringToLine(left, piece) > halfWidth) continue;
    const at = piece[0]![0] * n[0] + piece[0]![1] * n[1];
    left = largest([cutRing(left, n, at + halfWidth + GAP), cutRing(left, [-n[0], -n[1]], -at + halfWidth + GAP)]);
  }
  return left;
}

/** Cuts a ring along the one edge of another shape that leaves the most of it. */
function cutToShape(ring: Pt[], shape: readonly Pt[]): Pt[] {
  if (!ringsOverlap(ring, shape)) return ring;
  return largest(shape.flatMap((a, i) => {
    const n = normalOf(a, shape[(i + 1) % shape.length]!);
    if (!n) return [];
    const at = a[0] * n[0] + a[1] * n[1];
    return [cutRing(ring, n, at + GAP), cutRing(ring, [-n[0], -n[1]], -at + GAP)].filter((r) => r.length > 2 && !ringsOverlap(r, shape));
  }));
}

/** Drops points that stand on top of the one before. */
const tidy = (ring: Pt[]) => ring.filter((p, i) => {
  const before = ring.at(i - 1)!;
  return Math.hypot(p[0] - before[0], p[1] - before[1]) > 0.05;
});

export type Dropped = Record<'small' | 'large' | 'unseen' | 'taken' | 'thin', number>;

export type Traced = { id: string; outer: Pt[]; floors: number };

/**
 * Real outlines from Google, wherever the land is still empty. The surest ones go first.
 * `floorsOf` reads the satellite heights: where they show no building at all, the outline is left out.
 */
export function placeOutlines({ outlines }: Outlines, keep: KeepClear, floorsOf: (ring: Pt[]) => number | null): { placed: Traced[]; dropped: Dropped } {
  const dropped: Dropped = { small: 0, large: 0, unseen: 0, taken: 0, thin: 0 };
  const rings = [...keep.rings, ...keep.sea];
  const placed: Traced[] = [];
  for (const { id, ring } of outlines.toSorted((a, b) => b.confidence - a.confidence || (a.id < b.id ? -1 : 1))) {
    const whole = clipRing(ring.map((p) => project(p)).map((p): Pt => [p[0] + SHIFT[0], p[1] + SHIFT[1]]), keep.bounds);
    const area = whole.length ? ringArea(whole) : 0;
    if (area < SMALLEST) { dropped.small++; continue; }
    if (area > LARGEST) { dropped.large++; continue; }
    let left = whole;
    for (const other of rings) {
      if (left.length && boxesWithin(whole, other, 0)) left = cutToShape(left, other);
    }
    for (const { line, halfWidth } of keep.corridors) {
      if (left.length && boxesWithin(whole, line, halfWidth)) left = cutToStreet(left, line, halfWidth);
    }
    const outer = tidy(left);
    if (outer.length < 3 || ringArea(outer) < Math.max(SMALLEST, area * KEEP) || selfIntersects(outer) || !isFree(outer, { ...keep, coast: [], rings })) {
      dropped.taken++;
      continue;
    }
    if ((4 * Math.PI * ringArea(outer)) / perimeter(outer) ** 2 < COMPACT) { dropped.thin++; continue; }
    const floors = floorsOf(outer);
    if (floors === null) { dropped.unseen++; continue; }
    placed.push({ id: `gob/${id}`, outer, floors });
    rings.push(outer);
  }
  return { placed, dropped };
}
