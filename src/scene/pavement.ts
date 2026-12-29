import { cellKey, distToLine, distToSegment, type Pt } from '../shared/geometry.ts';
import { hash } from '../shared/hash.ts';
import type { Area } from '../shared/schema.ts';
import { distToTram } from '../shared/tram.ts';
import { estimateWidth, type Label } from './labels.ts';

type Street = Area['streets'][number];

const PIECE = 1.5;
/** Lines are looked up in squares of this size, with room for the largest margin that is asked for. */
const CELL = 12;
const ROOM = 3;

const direction = (a: Pt, b: Pt): Pt => {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
};

/**
 * OSM cuts one street into many pieces. Joining the pieces that run on into each other keeps
 * lane lines and sidewalks going instead of stopping at every cut.
 */
export function joinRoads(streets: readonly Street[]): Street[] {
  const open = streets.filter((s) => s.kind !== 'foot').map((s) => ({ ...s }));
  const done: Street[] = [];
  while (open.length) {
    const road = open.shift()!;
    for (let grew = true; grew;) {
      grew = false;
      for (const reversed of [false, true]) {
        if (reversed) road.line = road.line.toReversed();
        const [before, end] = [road.line.at(-2)!, road.line.at(-1)!];
        const ahead = direction(before, end);
        const options = open.flatMap((s, i) => {
          if (s.kind !== road.kind || s.width !== road.width || s.name !== road.name) return [];
          return [s.line, s.line.toReversed()].flatMap((line) => {
            const on = direction(line[0]!, line[1]!);
            const straight = ahead[0] * on[0] + ahead[1] * on[1];
            return Math.hypot(line[0]![0] - end[0], line[0]![1] - end[1]) < 0.05 && straight > 0.8 ? [{ i, line, straight }] : [];
          });
        }).toSorted((a, b) => b.straight - a.straight);
        const best = options[0];
        if (!best) continue;
        road.line = [...road.line, ...best.line.slice(1)];
        open.splice(best.i, 1);
        grew = true;
      }
    }
    done.push(road);
  }
  return done;
}

type Piece<T> = { of: T; a: Pt; b: Pt };
/** Finds the pieces of lines near a point quickly. It misses none that are closer than `room`, given for each line. */
export function linesNear<T extends { line: readonly Pt[] }>(lines: readonly T[], room: (line: T) => number): (p: Pt) => readonly Piece<T>[] {
  const cells = new Map<number, Piece<T>[]>();
  const cell = (n: number) => Math.floor(n / CELL);
  for (const of of lines) {
    const r = room(of);
    of.line.slice(1).forEach((b, i) => {
      const a = of.line[i]!;
      for (let x = cell(Math.min(a[0], b[0]) - r); x <= cell(Math.max(a[0], b[0]) + r); x++) {
        for (let z = cell(Math.min(a[1], b[1]) - r); z <= cell(Math.max(a[1], b[1]) + r); z++) {
          const list = cells.get(cellKey(x, z));
          if (list) list.push({ of, a, b });
          else cells.set(cellKey(x, z), [{ of, a, b }]);
        }
      }
    });
  }
  return (p) => cells.get(cellKey(cell(p[0]), cell(p[1]))) ?? [];
}

/** Answers "is this point on a road?" quickly. */
export function createRoads(area: Area) {
  const roads = joinRoads(area.streets);
  const near = linesNear(roads, (s) => s.width / 2 + ROOM);
  const onRoad = (p: Pt, except: Street | null, margin = 0) =>
    near(p).some(({ of, a, b }) => of !== except && distToSegment(p, a, b) < of.width / 2 + margin);
  return { roads, onRoad, near };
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

/** Every place where another wide road meets this one, once for each way the road leaves it. */
function junctions(road: Street, roads: readonly Street[]) {
  return road.line.flatMap((at, i) => {
    const other = roads.find((r) => r !== road && r.width >= 7 && distToLine(at, r.line) < 1);
    if (!other) return [];
    return [road.line[i - 1], road.line[i + 1]].flatMap((next) => (next ? [{ at, next, other }] : []));
  });
}

/** Round iron covers in the middle of a lane. */
export function manholes(area: Area): Pt[] {
  const { roads, onRoad } = createRoads(area);
  return roads.filter((r) => r.width >= 7).flatMap((road) =>
    road.line.slice(1).flatMap((b, i): Pt[] => {
      const a = road.line[i]!;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dir = direction(a, b);
      const found: Pt[] = [];
      for (let d = 6 + (hash(`manhole/${road.id}/${i}`) % 12); d < length - 3; d += 27) {
        const p: Pt = [a[0] + dir[0] * d - dir[1] * road.width * 0.22, a[1] + dir[1] * d + dir[0] * road.width * 0.22];
        if (!onRoad(p, road, 1) && distToTram(p, area) >= 2.2) found.push(p);
      }
      return found;
    }));
}

/** White paint as flat rectangles: middle, direction, length along it, and width. */
export type Paint = { at: Pt; dir: Pt; length: number; width: number };

const DASH = 2.6;
const ZEBRA = 2.8;

export function roadPaint(area: Area, names: readonly Label[]): Paint[] {
  const { roads, onRoad } = createRoads(area);
  const paint: Paint[] = [];
  const texts = names.filter((l) => l.kind === 'street').map((l) => ({
    at: [l.at[0], l.at[2]] as Pt, reach: Math.min(l.maxWidth, estimateWidth(l.name, l.size)) / 2 + 1.5,
  }));
  const clear = (p: Pt, road: Street, margin: number) =>
    !onRoad(p, road, margin) && distToTram(p, area) >= 1.8 &&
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
          if (clear(at(d, lane), road, 1.5)) paint.push({ at: at(d, lane), dir, length: DASH, width: 0.13 });
        }
      }
    }
    if (road.kind === 'major') {
      for (const side of [1, -1]) {
        const inset = side * (road.width / 2 - 0.35);
        const off = (p: Pt, d: Pt): Pt => [p[0] - d[1] * inset, p[1] + d[0] * inset];
        for (const { a, b, dir } of runs(road.line, (p, d) => !onRoad(off(p, d), road, 0.4) && distToTram(off(p, d), area) >= 1.8)) {
          const [p, q] = [off(a, dir), off(b, dir)];
          paint.push({ at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], dir, length: Math.hypot(q[0] - p[0], q[1] - p[1]), width: 0.12 });
        }
      }
    }
    // Zebra crossings on both sides of every junction with another wide road.
    const crossed: Pt[] = [];
    for (const { at: end, next, other } of junctions(road, roads)) {
      const length = Math.hypot(next[0] - end[0], next[1] - end[1]);
      const back = other.width / 2 + 2.6;
      if (length < back + 3) continue;
      const dir = direction(end, next);
      const middle: Pt = [end[0] + dir[0] * back, end[1] + dir[1] * back];
      if (!clear(middle, road, 1.5) || crossed.some((c) => Math.hypot(c[0] - middle[0], c[1] - middle[1]) < 18)) continue;
      crossed.push(middle);
      for (let across = -road.width / 2 + 0.6; across <= road.width / 2 - 0.5; across += 1) {
        paint.push({ at: [middle[0] - dir[1] * across, middle[1] + dir[0] * across], dir, length: ZEBRA, width: 0.5 });
      }
    }
  }
  // No lane line runs through a crossing.
  const stripes = paint.filter((p) => p.length === ZEBRA);
  return paint.filter((p) => p.length !== DASH || stripes.every((z) => Math.hypot(z.at[0] - p.at[0], z.at[1] - p.at[1]) > 3.4));
}
