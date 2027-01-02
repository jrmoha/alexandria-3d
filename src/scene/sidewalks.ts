import { cellKey, distToLine, distToSegment, inRing, insideAny, type Pt } from '../shared/geometry.ts';
import { hash } from '../shared/hash.ts';
import type { Area } from '../shared/schema.ts';
import { betweenTracks, ONE_BED, tramTracks } from '../shared/tram.ts';
import type { Box } from './details.ts';
import { GROUNDS } from './groundsPlace.ts';
import { lampPositions } from './lampPositions.ts';
import { createRoads, linesNear } from './pavement.ts';
import { promenade } from './shore.ts';
import { wirePoles } from './station.ts';
import { BINS, TAPS } from './osmObjects.ts';

type Street = Area['streets'][number];

const SIDEWALK = 1.7;
/** A sidewalk narrower than this is left out. */
const NARROW = 0.35;
export const SIDEWALK_TOP = 0.16;
/** On a walking street it is as low as this, just above the road, and it goes down to there over a few meters. */
const FLUSH = 0.09;
const RAMP = 2.4;
const STEP = 1.5;
/** Around a bend there is a point at least every 12 degrees. */
const BEND = Math.PI / 15;
const CURB = 0.1;
const STONE = 1.2;
/** Paving goes on to the nearest wall, up to this far behind the sidewalk. */
const FILL = 9;
const FILL_STEP = 0.75;
/** Car parks and yards have their own ground, so there it only closes a gap this narrow. */
const YARD_GAP = 2.6;
/** How round a corner can be, in meters. It gets the first one that fits. */
const ROUND = [4.5, 3.5, 2.6, 1.8];
/** Room that a round corner leaves for walking, and beside lamps, trees and bins. */
const PASS = 1;
const BESIDE = 0.5;

/** Where the white line lies, seen from the road's edge. */
const LINE = -0.35;
/** Parts that aren't straight: around a bend, and around a corner into a smaller street. */
const CURVE = -1;
const AWAY = -2;

/** A point on the edge of a road: the way out from the road, meters from the start, how far the paving goes, and how far it has come down to a walking street, from 0 to 1. */
type Edge = { p: Pt; n: Pt; s: number; part: number; wide: number; fill: number; low: number };
/** Raised paving with four corners: two along the road, then the two behind them. `s` is meters along the road at each end, and `tops` how high it is there. */
export type Slab = { near: [Pt, Pt]; far: [Pt, Pt]; s: [number, number]; tops: [number, number]; ends: [boolean, boolean] };

/** The bit of road in front of a round corner. */
export type Corner = { kind: 'major' | 'minor'; ring: Pt[] };
type Run = { points: Edge[]; road: Street; top: number; measured: (e: Edge) => Edge; jumps: Jumps };
type Jumps = (a: Edge, b: Edge, measure?: (e: Edge) => Edge) => Edge[];

const out = ({ p, n }: Pick<Edge, 'p' | 'n'>, d: number): Pt => [p[0] + n[0] * d, p[1] + n[1] * d];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: Edge, b: Edge, t: number): Edge => {
  const n: Pt = [mix(a.n[0], b.n[0], t), mix(a.n[1], b.n[1], t)];
  const length = Math.hypot(...n) || 1;
  return {
    p: [mix(a.p[0], b.p[0], t), mix(a.p[1], b.p[1], t)], n: [n[0] / length, n[1] / length],
    s: mix(a.s, b.s, t), part: a.part, wide: mix(a.wide, b.wide, t), fill: mix(a.fill, b.fill, t), low: mix(a.low, b.low, t),
  };
};

/** Halves the distance between a spot that passes and one that doesn't, until they almost touch. Returns the one that passes. */
function lastGood(good: number, bad: number, test: (t: number) => boolean, times = 6): number {
  for (let i = 0; i < times; i++) {
    const middle = (good + bad) / 2;
    if (test(middle)) good = middle;
    else bad = middle;
  }
  return good;
}

/** One side of a road as points on its edge. It goes round the outside of bends, and round the ends in `round`. */
function edgeOf(road: Street, side: 1 | -1, round: readonly [boolean, boolean]): Edge[] {
  const r = road.width / 2;
  const line = road.line.filter((p, i, all) => i === 0 || Math.hypot(p[0] - all[i - 1]![0], p[1] - all[i - 1]![1]) > 0.05);
  const edge: Edge[] = [];
  const add = (middle: Pt, n: Pt, part: number) => {
    const p: Pt = [middle[0] + n[0] * r, middle[1] + n[1] * r];
    const last = edge.at(-1);
    edge.push({ p, n, part, s: last ? last.s + Math.hypot(p[0] - last.p[0], p[1] - last.p[1]) : 0, wide: 0, fill: 0, low: 0 });
  };
  const arc = (middle: Pt, from: number, turn: number, part: number) => {
    const steps = Math.ceil(Math.abs(turn) / BEND);
    for (let k = 1; k < steps; k++) add(middle, [Math.cos(from + (turn * k) / steps), Math.sin(from + (turn * k) / steps)], part);
  };
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const angle = Math.atan2(b[1] - a[1], b[0] - a[0]) + (side * Math.PI) / 2;
    const n: Pt = [Math.cos(angle), Math.sin(angle)];
    if (i === 1 && round[0]) arc(a, angle + (side * Math.PI) / 2, (-side * Math.PI) / 2, CURVE);
    const pieces = Math.max(1, Math.round(length / STEP));
    for (let k = 0; k <= pieces; k++) add([mix(a[0], b[0], k / pieces), mix(a[1], b[1], k / pieces)], n, i);
    const next = line[i + 1];
    if (next) {
      const ahead = Math.atan2(next[1] - b[1], next[0] - b[0]) + (side * Math.PI) / 2 - angle;
      const turn = Math.atan2(Math.sin(ahead), Math.cos(ahead));
      if (turn * side < 0) arc(b, angle, turn, CURVE);
    } else if (round[1]) arc(b, angle, (-side * Math.PI) / 2, CURVE);
  }
  return edge;
}

/** Streets for walking are at least this wide. Narrower footpaths run through gardens and alleys. */
const WALKING = 4;
const isWalking = ({ kind, width }: Street) => kind === 'foot' && width >= WALKING;
/** The paving of a walking street goes on to a wall up to this far beside it, as far as paving behind a sidewalk. */
const BESIDE_PATH = SIDEWALK + FILL;
/** It also runs on past a gap between houses, up to this far from the last one. */
const OPENING = 10;

/** What paving beside a walking street meets: walls, and ground that belongs to something else. */
function around(area: Area, near: ReturnType<typeof createRoads>['near'], byTram: (p: Pt, within: number) => boolean) {
  const walled = insideAny(area.buildings.map((b) => b.outer));
  const other = insideAny([...[...area.greens, ...area.squares].map((g) => g.outer), ...area.sea, ...[...GROUNDS.values()].map((g) => g.outer)]);
  // A road that ends on the path ends flat, so the ground beyond its end is free.
  const onRoad = (p: Pt) => near(p).some(({ of, a, b }) => {
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const t = (p[0] - a[0]) * dx + (p[1] - a[1]) * dz;
    return t >= 0 && t <= dx * dx + dz * dz && distToSegment(p, a, b) < of.width / 2;
  });
  const blocked = (p: Pt) => other(p) || onRoad(p) || byTram(p, 1.4);
  return { walled, blocked };
}

/** The paving of walking streets between the path that OSM has and the walls on both sides, as four corners each. */
function besidePaths(area: Area, near: ReturnType<typeof createRoads>['near'], byTram: (p: Pt, within: number) => boolean): Pt[][] {
  const { walled, blocked } = around(area, near, byTram);
  /** Meters to the wall, or how much is free when there is none. */
  const look = (e: Edge): { wall: boolean; free: number } => {
    let free = 0;
    for (let d = 0.02; d <= BESIDE_PATH; d += 0.25) {
      if (walled(out(e, d))) return { wall: true, free: lastGood(free, d, (t) => !walled(out(e, t))) + 0.2 };
      if (blocked(out(e, d))) return { wall: false, free };
      free = d;
    }
    return { wall: false, free };
  };
  /** Where a yard or an alley opens between two houses, the paving runs on, as deep as at the house that stands further back. */
  const depths = (edge: readonly Edge[]): Edge[] => {
    const seen = edge.map(look);
    return edge.map((e, i) => {
      const { wall, free } = seen[i]!;
      if (wall) return { ...e, fill: free };
      const [from, to] = [seen.findLastIndex((o, k) => k < i && o.wall), seen.findIndex((o, k) => k > i && o.wall)];
      const [a, b] = [edge[from], edge[to]];
      if ((a ? e.s - a.s : Infinity) > OPENING && (b ? b.s - e.s : Infinity) > OPENING) return { ...e, fill: 0 };
      return { ...e, fill: Math.min(free, Math.max(seen[from]?.free ?? 0, seen[to]?.free ?? 0)) };
    });
  };
  return area.streets.filter(isWalking).flatMap((path) => ([1, -1] as const).flatMap((side) => {
    const edge = edgeOf(path, side, [false, false]);
    if (!edge.length) return [];
    const fine = edge.flatMap((e, i) => (i ? [0.2, 0.4, 0.6, 0.8, 1].map((t) => between(edge[i - 1]!, e, t)) : [e]));
    const kept = simpler(depths(fine), 'fill');
    return kept.slice(1).flatMap((b, i): Pt[][] => {
      const a = kept[i]!;
      // It starts a little under the path, so no gap shows.
      return a.fill > 0 && b.fill > 0 ? [[out(a, -0.1), out(b, -0.1), out(b, b.fill), out(a, a.fill)]] : [];
    });
  }));
}

/** Small squares for spots that walls leave bare: `CRUMB` meters wide, in areas up to `HOLE` square meters. */
const CRUMB = 0.25;
const HOLE = 15;

/** Bare ground that is left between the paving of walking streets and the walls, where a wall jumps back or a street ends. */
function leftovers(area: Area, paths: readonly Pt[][], slabs: readonly Slab[], { walled, blocked }: ReturnType<typeof around>): Pt[][] {
  const paved = insideAny([...paths, ...slabs.map(({ near: [a, b], far: [d, c] }) => [a, b, c, d])]);
  const walking = linesNear(area.streets.filter((s) => s.kind === 'foot'), (s) => s.width / 2);
  const covered = (p: Pt) => paved(p) || walking(p).some(({ of, a, b }) => distToSegment(p, a, b) < of.width / 2);
  type Spot = 'bare' | 'wall' | 'paved' | 'other';
  const seen = new Map<number, Spot>();
  const middle = (i: number, j: number): Pt => [(i + 0.5) * CRUMB, (j + 0.5) * CRUMB];
  const look = (i: number, j: number): Spot => {
    const known = seen.get(cellKey(i, j));
    if (known) return known;
    const p = middle(i, j);
    const spot = walled(p) ? 'wall' : covered(p) ? 'paved' : blocked(p) ? 'other' : 'bare';
    seen.set(cellKey(i, j), spot);
    return spot;
  };
  const done = new Set<number>();
  const found: Pt[][] = [];
  const cell = (n: number) => Math.floor(n / CRUMB);
  // From the far edges and ends of the paving into the bare ground, as far as it goes on.
  const starts = paths.flatMap(([a, b, c, d]) => [[d!, c!], [a!, d!], [b!, c!]].flatMap(([from, to]) => {
    const steps = Math.ceil(Math.hypot(to![0] - from![0], to![1] - from![1]) / CRUMB);
    return Array.from({ length: steps + 1 }, (_, k): Pt => [mix(from![0], to![0], k / (steps || 1)), mix(from![1], to![1], k / (steps || 1))]);
  }));
  for (const p of starts) for (const [x, z] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    const first: [number, number] = [cell(p[0]) + x, cell(p[1]) + z];
    if (done.has(cellKey(...first)) || look(...first) !== 'bare') continue;
    const [hole, touches] = [[first], new Set<Spot>()];
    done.add(cellKey(...first));
    for (let k = 0; k < hole.length && hole.length * CRUMB ** 2 <= HOLE; k++) for (const [dx, dz] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      const next: [number, number] = [hole[k]![0] + dx, hole[k]![1] + dz];
      const spot = look(...next);
      touches.add(spot);
      if (spot !== 'bare' || done.has(cellKey(...next))) continue;
      done.add(cellKey(...next));
      hole.push(next);
    }
    // Larger ones are open ground. Without a wall it is the edge of something else, unless it is tiny.
    if (hole.length * CRUMB ** 2 > (touches.has('wall') ? HOLE : 1)) continue;
    const rows = new Map<number, number[]>();
    for (const [i, j] of hole) rows.set(j, [...(rows.get(j) ?? []), i]);
    for (const [j, row] of rows) {
      const line = row.toSorted((m, n) => m - n);
      for (let k = 0, from = 0; k < line.length; k++) {
        if (line[k + 1] === line[k]! + 1) continue;
        // A little wider, so that it reaches under the wall and leaves no gap.
        const [x0, x1, z0, z1] = [(line[from]! - 0.6) * CRUMB, (line[k]! + 1.6) * CRUMB, (j - 0.6) * CRUMB, (j + 1.6) * CRUMB];
        found.push([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);
        from = k + 1;
      }
    }
  }
  return found;
}

/** Says how far each point of a sidewalk has come down, so it doesn't stand on a walking street like a step. */
function lowering(area: Area, paths: readonly Pt[][]) {
  const beside = insideAny(paths);
  const walking = linesNear(area.streets.filter(isWalking), (s) => s.width / 2);
  const onWalk = (p: Pt) => beside(p) || walking(p).some(({ of, a, b }) => distToSegment(p, a, b) < of.width / 2);
  return (points: readonly Edge[]): readonly Edge[] => {
    const flush = points.filter((e) => onWalk(out(e, e.wide / 2)) || (e.fill === 0 && onWalk(out(e, e.wide + 0.1))));
    if (!flush.length) return points;
    return points.map((e) => ({ ...e, low: Math.max(0, 1 - Math.min(...flush.map((f) => Math.abs(f.s - e.s))) / RAMP) }));
  };
}

/** Says how far paving can go before it meets something. It ends just inside walls, so no gap shows. */
function createReach(area: Area, onRoad: (p: Pt, except: null, margin: number) => boolean, byTram: (p: Pt, within: number) => boolean, paths: readonly Pt[][]) {
  const walled = insideAny(area.buildings.map((b) => b.outer));
  // A narrow footpath ends at the paving. It would cut a ditch through it.
  const footpaths = linesNear(area.streets.filter(isWalking), (s) => s.width / 2);
  // The Corniche has its own paving.
  const walk = promenade(area);
  const open = insideAny([
    ...area.greens.map((g) => g.outer), ...area.squares.map((s) => s.outer), ...area.sea, ...paths,
    ...Array.from({ length: walk.length / 3 }, (_, i) => walk.slice(i * 3, i * 3 + 3)),
  ]);
  const stops = (p: Pt) => open(p) || onRoad(p, null, 0.3) || byTram(p, 1.9) || footpaths(p).some(({ of, a, b }) => distToSegment(p, a, b) < of.width / 2);
  const yard = insideAny([...GROUNDS.values()].map((g) => g.outer));
  return (edge: Edge): number => {
    const at = (d: number) => out(edge, SIDEWALK + d);
    const byWall = [0.5, 1, 1.5, 2, YARD_GAP].some((d) => walled(at(d)));
    let before = 0;
    for (let d = FILL_STEP / 2; d <= FILL; d += FILL_STEP) {
      if (walled(at(d))) {
        const wall = lastGood(before, d, (t) => !walled(at(t)));
        // A narrow bit of garden can lie between the sidewalk and the wall.
        return open(at(wall / 2)) ? 0 : wall + 0.2;
      }
      if (!byWall && yard(at(d))) return yard(at(0.02)) ? 0 : lastGood(before, d, (t) => !yard(at(t)));
      if (stops(at(d))) return before === 0 && stops(at(0.02)) ? 0 : lastGood(before, d, (t) => !stops(at(t)));
      before = d;
    }
    return FILL;
  };
}

const CURBS = [0xcfc8b8, 0xc3bbaa, 0xd6d0c2, 0xb9b2a4];
/** Main streets have worn black and yellow curbs, as in the photos of the Cecil. */
const PAINTED = [[0x3a3a38, 0x47453f], [0xc9a94a, 0xb99c4c]] as const;
const curbColor = (road: Street, i: number) => {
  const dice = hash(`curb/${road.id}/${i}`);
  return road.kind === 'major' ? PAINTED[Math.floor(i / 2) % 2]![dice % 2]! : CURBS[dice % CURBS.length]!;
};

/** Leaves out points that a straight piece of paving passes through anyway. */
function simpler(run: readonly Edge[], depth: 'wide' | 'fill'): Edge[] {
  const kept = [run[0]!];
  for (let from = 0, i = 1; i < run.length; i++) {
    const [a, b] = [run[from]!, run[i + 1]];
    const straight = b && b.part === a.part && a.part >= 0 && run.slice(from + 1, i + 1).every((e) =>
      Math.abs(mix(a[depth], b[depth], (e.s - a.s) / (b.s - a.s || 1)) - e[depth]) < 0.03 && Math.abs(mix(a.low, b.low, (e.s - a.s) / (b.s - a.s || 1)) - e.low) < 0.03);
    if (straight) continue;
    kept.push(run[i]!);
    from = i;
  }
  return kept;
}

/** How high paving is that lies `top` high away from walking streets. */
const heightOf = (top: number, low: number) => mix(top, FLUSH, low);

/** Curb stones along a run, each a straight piece between two spots on the edge. */
function stones(run: readonly Edge[], road: Street, top: number): Box[] {
  const line = run.map((e) => out(e, CURB));
  const along = [0];
  for (let i = 1; i < line.length; i++) along.push(along[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
  // Short stones around curves, long ones on straight stretches.
  const curved = (i: number) => run[i]!.part < 0 || run[i - 1]!.part < 0;
  const cuts = [0];
  for (let i = 1; i < line.length; i++) {
    if (i < line.length - 1 && curved(i + 1) === curved(i)) continue;
    const from = cuts.at(-1)!;
    const count = Math.max(1, Math.round((along[i]! - from) / (curved(i) ? STONE / 3 : STONE)));
    for (let n = 1; n <= count; n++) cuts.push(mix(from, along[i]!, n / count));
  }
  let k = 1;
  const spot = (s: number): [x: number, z: number, low: number] => {
    while (k < line.length - 1 && along[k]! < s) k++;
    const t = Math.min(1, (s - along[k - 1]!) / (along[k]! - along[k - 1]! || 1));
    return [mix(line[k - 1]![0], line[k]![0], t), mix(line[k - 1]![1], line[k]![1], t), mix(run[k - 1]!.low, run[k]!.low, t)];
  };
  const found: Box[] = [];
  for (let i = 1, a = spot(0); i < cuts.length; i++) {
    const b = spot(cuts[i]!);
    const high = heightOf(top, (a[2] + b[2]) / 2) + 0.015;
    found.push({
      at: [(a[0] + b[0]) / 2, high / 2, (a[1] + b[1]) / 2],
      size: [Math.hypot(b[0] - a[0], b[1] - a[1]) + (i === cuts.length - 1 || cuts[i]! - cuts[i - 1]! < STONE / 2 ? 0.05 : -0.015), high, 0.2],
      turn: Math.atan2(-(b[1] - a[1]), b[0] - a[0]), color: curbColor(road, Math.floor((cuts[i]! + cuts[i - 1]!) / 2 / STONE)),
    });
    a = b;
  }
  return found;
}

/** The straight part at one end of a run, seen from that end. */
function straightEnd({ points }: Run, last: boolean) {
  const list = last ? points.toReversed() : points;
  const first = list[0]!;
  const bend = list.findIndex((e) => e.part !== first.part);
  const far = list.at(bend < 0 ? -1 : bend - 1)!;
  const length = Math.hypot(far.p[0] - first.p[0], far.p[1] - first.p[1]);
  if (first.part < 0 || length < 1) return null;
  // Without a bend, the corner at the other end needs its half.
  return { p: first.p, n: first.n, length, room: length * (bend < 0 ? 0.45 : 0.9), dir: [(far.p[0] - first.p[0]) / length, (far.p[1] - first.p[1]) / length] as Pt };
}

const CELL = 12;
/** Finds all points in the square around a spot and the squares next to it. A corner is smaller than one square. */
function pointsNear(points: readonly Pt[]): (p: Pt) => Pt[] {
  const cells = new Map<number, Pt[]>();
  const cell = (n: number) => Math.floor(n / CELL);
  for (const p of points) {
    const key = cellKey(cell(p[0]), cell(p[1]));
    const list = cells.get(key);
    if (list) list.push(p);
    else cells.set(key, [p]);
  }
  return (p) => [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => cells.get(cellKey(cell(p[0]) + i, cell(p[1]) + j)) ?? []));
}

/** Rounds the corners where the curbs of two roads meet. Each road's curb goes round half of the corner. */
function roundCorners(runs: readonly Run[], blocked: (p: Pt) => boolean, things: readonly Pt[]): Corner[] {
  const ends = runs.flatMap((run) => [false, true].flatMap((last) => {
    const end = straightEnd(run, last);
    return end ? [{ run, last, ...end }] : [];
  }));
  const curbsNear = pointsNear(runs.flatMap(({ points }) => points.flatMap((e, i): Pt[] => (i ? [0.25, 0.5, 0.75, 1].map((t) => out(between(points[i - 1]!, e, t), CURB)) : [out(e, CURB)]))));
  const thingsNear = pointsNear(things);
  const used = new Set<(typeof ends)[number]>();
  const corners: Corner[] = [];
  for (const [i, a] of ends.entries()) {
    if (used.has(a)) continue;
    const b = ends.slice(i + 1).find((o) => o.run !== a.run && !used.has(o) && Math.hypot(o.p[0] - a.p[0], o.p[1] - a.p[1]) < 0.6);
    if (!b) continue;
    const cross = a.dir[0] * b.dir[1] - a.dir[1] * b.dir[0];
    const angle = Math.acos(Math.max(-1, Math.min(1, a.dir[0] * b.dir[0] + a.dir[1] * b.dir[1])));
    // Sharp points and corners that are almost straight stay as they are.
    if (angle < 0.7 || angle > 2.6) continue;
    const k = ((b.p[0] - a.p[0]) * b.dir[1] - (b.p[1] - a.p[1]) * b.dir[0]) / cross;
    const tip: Pt = [a.p[0] + a.dir[0] * k, a.p[1] + a.dir[1] * k];
    // Both sidewalks must lie inside the corner.
    if (a.n[0] * b.dir[0] + a.n[1] * b.dir[1] < 0 || b.n[0] * a.dir[0] + b.n[1] * a.dir[1] < 0 || Math.abs(k) > 0.6) continue;
    const from = Math.atan2(a.n[1], a.n[0]);
    const turn = Math.atan2(a.n[0] * b.n[1] - a.n[1] * b.n[0], a.n[0] * b.n[0] + a.n[1] * b.n[1]);
    const half = Math.max(2, Math.ceil(Math.abs(turn) / 2 / BEND));
    const [curbs, beside] = [curbsNear(tip), thingsNear(tip)];
    for (const r of ROUND) {
      const back = r / Math.tan(angle / 2);
      if (back > Math.min(a.room, b.room)) continue;
      const center: Pt = [tip[0] + a.dir[0] * back + a.n[0] * r, tip[1] + a.dir[1] * back + a.n[1] * r];
      const arc = Array.from({ length: half * 2 + 1 }, (_, j): Pick<Edge, 'p' | 'n'> => {
        const n: Pt = [Math.cos(from + (turn * j) / half / 2), Math.sin(from + (turn * j) / half / 2)];
        return { p: [center[0] - n[0] * r, center[1] - n[1] * r], n };
      });
      const ring = [tip, ...arc.map((e) => e.p)];
      const crossed = curbs.some((p) => Math.hypot(p[0] - tip[0], p[1] - tip[1]) < back && inRing(p, ring) && distToLine(p, [...ring, tip]) > CURB + 0.02);
      if (crossed || arc.some((e) => blocked(out(e, PASS)) || blocked(out(e, CURB))) || beside.some((t) => Math.hypot(t[0] - tip[0], t[1] - tip[1]) < back + BESIDE && (inRing(t, ring) || distToLine(t, [...ring, tip]) < BESIDE))) continue;

      const into = a.run.road.kind === b.run.road.kind ? CURVE : AWAY;
      const step = (Math.abs(turn) * r) / half / 2;
      for (const [end, mine] of [[a, arc.slice(0, half + 1)], [b, arc.slice(half).toReversed()]] as const) {
        const { points, measured, jumps } = end.run;
        const list = end.last ? points.toReversed() : points;
        const away = (e: Edge) => (e.p[0] - tip[0]) * end.dir[0] + (e.p[1] - tip[1]) * end.dir[1];
        const at = list.findIndex((e) => away(e) > back + 0.05);
        const start = list[at]!;
        const sign = end.last ? 1 : -1;
        const s = start.s + sign * (away(start) - back);
        // Behind the corner's center the paving of both roads takes over.
        const capped = (e: Edge): Edge => {
          const full = measured(e);
          const wide = Math.min(full.wide, r);
          return { ...full, part: into, wide, fill: Math.min(full.fill, r - wide) };
        };
        const joined = mine.map((e, j): Edge => {
          const spot = { ...e, s: s + sign * step * j, part: j === 0 ? start.part : into, wide: 0, fill: 0, low: 0 };
          return j === 0 ? measured(spot) : capped(spot);
        }).flatMap((e, j, line) => (j ? [...jumps(line[j - 1]!, e, capped), e] : [e]));
        const line = [...joined.toReversed(), ...list.slice(at)];
        end.run.points = end.last ? line.toReversed() : line;
        used.add(end);
      }
      // It reaches a little under both roads, so no gap shows.
      const under = (p: Pt, n: Pt): Pt => [p[0] - n[0] * 0.1, p[1] - n[1] * 0.1];
      corners.push({
        kind: a.run.road.kind === 'major' || b.run.road.kind === 'major' ? 'major' : 'minor',
        ring: [under(under(tip, a.n), b.n), under(arc[0]!.p, a.n), ...arc.map((e) => e.p), under(arc.at(-1)!.p, b.n)],
      });
      break;
    }
  }
  return corners;
}

type Sidewalks = { slabs: Slab[]; fills: Slab[]; curbs: Box[]; lanes: { a: Pt; b: Pt }[]; corners: Corner[]; edges: Pt[][]; paths: Pt[][] };
const done = new WeakMap<Area, Sidewalks>();

/** The roads, the details and the people share one result per map. */
export function sidewalks(area: Area): Sidewalks {
  const known = done.get(area) ?? buildSidewalks(area);
  done.set(area, known);
  return known;
}

/**
 * Raised sidewalks beside every road, with a stone curb and paving up to the walls. They follow the road's edge
 * and end exactly where another road begins. `lanes` are the straight parts, for people to walk on.
 */
function buildSidewalks(area: Area): Sidewalks {
  const all: Run[] = [];
  const { roads, onRoad, near } = createRoads(area);
  const tracks = linesNear(tramTracks(area).map((line) => ({ line })), () => ONE_BED);
  const byTram = (p: Pt, within: number) => tracks(p).some(({ a, b }) => distToSegment(p, a, b) < within);
  const paths = besidePaths(area, near, byTram);
  const reach = createReach(area, onRoad, byTram, paths);
  const wet = insideAny(area.sea);
  const [slabs, fills, curbs, lanes]: [Slab[], Slab[], Box[], { a: Pt; b: Pt }[]] = [[], [], [], []];
  const key = (p: Pt) => p.join();
  const joints = new Map<string, Street[]>();
  for (const road of roads) for (const p of new Set(road.line.map(key))) joints.set(p, [...(joints.get(p) ?? []), road]);

  for (const [index, road] of roads.entries()) {
    const [first, last] = [road.line[0]!, road.line.at(-1)!];
    // Where roads meet end to end, one of the widest goes round the joint.
    const rounds = (p: Pt) => {
      const here = joints.get(key(p))!;
      return here.length > 1 && !here.some((o, i) => o.width === road.width && i < here.indexOf(road) && [o.line[0]!, o.line.at(-1)!].some((q) => key(q) === key(p)));
    };
    const closed = key(first) === key(last);
    const taken = (q: Pt) => near(q).some(({ of, a, b }) => distToSegment(q, a, b) < of.width / 2 - (of === road ? 0.05 : 0)) || wet(q) || byTram(q, 1.6) || betweenTracks(q, tracks(q));
    // On the inside of a bend, the curb stops where the next stretch of the same road begins.
    const inBend = (q: Pt) => near(q).some(({ of, a, b }) => of === road && distToSegment(q, a, b) < road.width / 2 + CURB - 0.005);
    const width = (e: Edge): number => {
      if (inBend(out(e, CURB))) return 0;
      let before = 0;
      for (const d of [CURB, NARROW, 0.8, 1.25, SIDEWALK]) {
        if (taken(out(e, d))) return before < NARROW ? 0 : lastGood(before, d, (t) => !taken(out(e, t)));
        before = d;
      }
      return SIDEWALK;
    };
    const measured = (e: Edge): Edge => {
      const wide = width(e);
      const fill = wide === SIDEWALK ? reach(e) : 0;
      return { ...e, wide, fill: fill < 0.1 ? 0 : fill };
    };
    /** Where the wall behind jumps back or forward between two points, more points around the jump, so the paving doesn't cut the corner. */
    const jumps: Jumps = (a, b, measure = measured) => {
      if (Math.abs(b.s - a.s) < 0.06 || (Math.abs(a.fill - b.fill) < 0.4 && a.fill > 0 === b.fill > 0 && Math.abs(a.wide - b.wide) < 0.4)) return [];
      const half = measure(between(a, b, 0.5));
      return half.wide > 0 ? [...jumps(a, half, measure), half, ...jumps(half, b, measure)] : [];
    };
    const top = SIDEWALK_TOP - (index % 4) * 0.0015;

    for (const side of [1, -1] as const) {
      const edge = edgeOf(road, side, [rounds(first) || closed, rounds(last)]);
      let run: Edge[] = [];
      const end = () => {
        const [from, to] = [run[0], run.at(-1)];
        // Not for crumbs, but a loop may end where it starts.
        if (from && to && (to.s - from.s > 3 || Math.hypot(to.p[0] - from.p[0], to.p[1] - from.p[1]) > 0.15)) all.push({ points: run, road, top, measured, jumps });
        run = [];
      };
      let previous: Edge | undefined;
      for (const spot of edge) {
        const now = measured(spot);
        const before = previous;
        previous = now;
        if (before && before.wide > 0 !== now.wide > 0) {
          const starts = now.wide > 0;
          const t = lastGood(starts ? 1 : 0, starts ? 0 : 1, (k) => width(between(before, now, k)) > 0);
          const border = measured(between(before, now, t));
          if (starts && border.wide > 0) run.push({ ...border, part: now.part }, ...jumps({ ...border, part: now.part }, now));
          if (!starts && border.wide > 0) run.push(...jumps(before, border), border);
          if (!starts) end();
        } else if (before && now.wide > 0) run.push(...jumps(before, now));
        if (now.wide > 0) run.push(now);
      }
      end();
    }
  }

  const walled = insideAny(area.buildings.map((b) => b.outer));
  const blocked = (p: Pt) => walled(p) || onRoad(p, null) || byTram(p, 1.9);
  // A bin in a roadway is moved to a free spot later, so the corner there can be round.
  const things = [...lampPositions(area), ...area.trees, ...wirePoles(area).map((p) => p.at), ...[...BINS.values()].filter((p) => !onRoad(p, null)), ...TAPS.values()];
  const corners = roundCorners(all, blocked, things);
  // A short bit of curb along the old edge would be left standing in front of a round corner.
  const edges: Pt[][] = [];
  const stranded = (points: readonly Edge[]) => points.at(-1)!.s - points[0]!.s < 4 && corners.some(({ ring }) =>
    Math.hypot(ring[0]![0] - points[0]!.p[0], ring[0]![1] - points[0]!.p[1]) < CELL &&
    points.every((e) => inRing(out(e, CURB), ring) || distToLine(out(e, CURB), [...ring, ring[0]!]) < 0.05));
  const lower = lowering(area, paths);
  for (const { points: flat, road, top } of all) {
    if (stranded(flat)) continue;
    const points = lower(flat);
    const wide = simpler(points, 'wide');
    for (let i = 1; i < wide.length; i++) {
      const [a, b] = [wide[i - 1]!, wide[i]!];
      slabs.push({ near: [out(a, 0.15), out(b, 0.15)], far: [out(a, a.wide), out(b, b.wide)], s: [a.s, b.s], tops: [heightOf(top, a.low), heightOf(top, b.low)], ends: [i === 1, i === wide.length - 1] });
    }
    const deep = simpler(points, 'fill');
    for (let i = 1; i < deep.length; i++) {
      const [a, b] = [deep[i - 1]!, deep[i]!];
      if (a.fill === 0 && b.fill === 0) continue;
      const [from, to] = [a, b].map((e) => e.wide) as [number, number];
      fills.push({
        near: [out(a, from), out(b, to)], far: [out(a, from + a.fill), out(b, to + b.fill)],
        s: [a.s, b.s], tops: [heightOf(SIDEWALK_TOP - 0.008, a.low), heightOf(SIDEWALK_TOP - 0.008, b.low)], ends: [i === 1, i === deep.length - 1],
      });
    }
    if (road.kind === 'major') edges.push(simpler(points.filter((e) => e.part !== AWAY), 'wide').map((e) => out(e, LINE)));
    curbs.push(...stones(points, road, top));
    for (let i = 0, from = 0; i < points.length; i++) {
      const next = points[i + 1];
      const fits = (e: Edge | undefined) => e && e.part === points[from]!.part && e.part >= 0 && e.wide === SIDEWALK;
      if (fits(next) && fits(points[from])) continue;
      if (i > from) lanes.push({ a: out(points[from]!, 1.4), b: out(points[i]!, 1.4) });
      from = i + 1;
    }
  }
  return { slabs, fills, curbs, lanes, corners, edges, paths: [...paths, ...leftovers(area, paths, [...slabs, ...fills], around(area, near, byTram))] };
}
