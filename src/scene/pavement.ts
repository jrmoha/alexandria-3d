import { distToLine, inRing, type Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import type { Box } from './details.ts';
import { estimateWidth, type Label } from './labels.ts';

type Street = Area['streets'][number];

const SIDEWALK = 1.7;
export const SIDEWALK_TOP = 0.16;
const PIECE = 1.5;

/** Answers "is this point on a road?" quickly. */
export function createRoads(area: Area) {
  const roads = area.streets.filter((s) => s.kind !== 'foot').map((s) => {
    const xs = s.line.map((p) => p[0]);
    const zs = s.line.map((p) => p[1]);
    return { s, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  });
  const onRoad = (p: Pt, except: Street | null, margin = 0) =>
    roads.some(({ s, x0, x1, z0, z1 }) => {
      const r = s.width / 2 + margin;
      return s !== except && p[0] > x0 - r && p[0] < x1 + r && p[1] > z0 - r && p[1] < z1 + r && distToLine(p, s.line) < r;
    });
  return { roads: roads.map((r) => r.s), onRoad };
}

/** Walks along a line in short pieces and joins neighbouring pieces that pass the test. */
function runs(line: readonly Pt[], test: (at: Pt, dir: Pt) => boolean) {
  const found: { a: Pt; b: Pt; dir: Pt }[] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.05) continue;
    const dir: Pt = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const pieces = Math.max(1, Math.round(length / PIECE));
    const at = (k: number): Pt => [a[0] + ((b[0] - a[0]) * k) / pieces, a[1] + ((b[1] - a[1]) * k) / pieces];
    let from = -1;
    for (let k = 0; k <= pieces; k++) {
      const ok = k < pieces && test(at(k + 0.5), dir);
      if (ok && from < 0) from = k;
      if (!ok && from >= 0) {
        found.push({ a: at(from), b: at(k), dir });
        from = -1;
      }
    }
  }
  return found;
}

/** Raised sidewalks beside every road, left out where roads meet, with a pale curb. */
export function sidewalks(area: Area): { slabs: Box[]; curbs: Box[] } {
  const { roads, onRoad } = createRoads(area);
  const slabs: Box[] = [];
  const curbs: Box[] = [];
  const tram = area.tram?.line;
  for (const road of roads) {
    for (const side of [1, -1]) {
      const out = (p: Pt, dir: Pt, d: number): Pt => [p[0] - dir[1] * d * side, p[1] + dir[0] * d * side];
      const free = (p: Pt, dir: Pt) =>
        [0.1, SIDEWALK / 2, SIDEWALK].every((d) => {
          const q = out(p, dir, road.width / 2 + d);
          return !onRoad(q, road) && distToLine(q, road.line) > road.width / 2 - 0.05 &&
            !area.sea.some((s) => inRing(q, s)) && !(tram && distToLine(q, tram) < 1.6);
        });
      for (const { a, b, dir } of runs(road.line, free)) {
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const middle: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        const turn = Math.atan2(-dir[1] * side, dir[0] * side);
        const box = (d: number, width: number, top: number, color: number): Box => {
          const [x, z] = out(middle, dir, road.width / 2 + d);
          return { at: [x, top / 2, z], size: [length + 0.12, top, width], turn, color };
        };
        slabs.push(box(SIDEWALK / 2 + 0.1, SIDEWALK - 0.1, SIDEWALK_TOP, 0xffffff));
        curbs.push(box(0.1, 0.2, SIDEWALK_TOP + 0.015, 0xcfc8b8));
      }
    }
  }
  return { slabs, curbs };
}

/** White paint as flat rectangles: middle, direction, length along it, and width. */
export type Paint = { at: Pt; dir: Pt; length: number; width: number };

export function roadPaint(area: Area, names: readonly Label[]): Paint[] {
  const { roads, onRoad } = createRoads(area);
  const paint: Paint[] = [];
  const tram = area.tram?.line;
  const texts = names.filter((l) => l.kind === 'street').map((l) => ({
    at: [l.at[0], l.at[2]] as Pt, reach: Math.min(l.maxWidth, estimateWidth(l.name, l.size)) / 2 + 1.5,
  }));
  const clear = (p: Pt, road: Street, margin: number) =>
    !onRoad(p, road, margin) && !(tram && distToLine(p, tram) < 1.8) &&
    texts.every((t) => Math.hypot(p[0] - t.at[0], p[1] - t.at[1]) > t.reach);

  for (const road of roads.filter((r) => r.width >= 7)) {
    const lanes = road.width >= 14 ? [-road.width / 6, road.width / 6] : [0];
    for (let i = 1; i < road.line.length; i++) {
      const [a, b] = [road.line[i - 1]!, road.line[i]!];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 4) continue;
      const dir: Pt = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      const at = (along: number, across: number): Pt => [a[0] + dir[0] * along - dir[1] * across, a[1] + dir[1] * along + dir[0] * across];
      for (const lane of lanes) {
        for (let d = 3; d < length - 1.5; d += 7) {
          if (clear(at(d, lane), road, 1.5)) paint.push({ at: at(d, lane), dir, length: 2.6, width: 0.13 });
        }
      }
    }
    if (road.kind === 'major') {
      for (const side of [1, -1]) {
        const inset = side * (road.width / 2 - 0.35);
        const off = (p: Pt, d: Pt): Pt => [p[0] - d[1] * inset, p[1] + d[0] * inset];
        for (const { a, b, dir } of runs(road.line, (p, d) => !onRoad(off(p, d), road, 0.4) && !(tram && distToLine(off(p, d), tram) < 1.8))) {
          const [p, q] = [off(a, dir), off(b, dir)];
          paint.push({ at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], dir, length: Math.hypot(q[0] - p[0], q[1] - p[1]), width: 0.12 });
        }
      }
    }
    // Zebra crossings where this road ends at another wide road.
    for (const line of [road.line, road.line.toReversed()]) {
      const [end, next] = [line[0]!, line[1]!];
      const other = roads.find((r) => r !== road && r.width >= 7 && r.name !== road.name && distToLine(end, r.line) < 1);
      const length = Math.hypot(next[0] - end[0], next[1] - end[1]);
      const back = (other?.width ?? 0) / 2 + 2.6;
      if (!other || length < back + 3) continue;
      const dir: Pt = [(next[0] - end[0]) / length, (next[1] - end[1]) / length];
      const middle: Pt = [end[0] + dir[0] * back, end[1] + dir[1] * back];
      if (!clear(middle, road, 1.5)) continue;
      for (let across = -road.width / 2 + 0.6; across <= road.width / 2 - 0.5; across += 1) {
        paint.push({ at: [middle[0] - dir[1] * across, middle[1] + dir[0] * across], dir, length: 2.8, width: 0.5 });
      }
    }
  }
  return paint;
}
