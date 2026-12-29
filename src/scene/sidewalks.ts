import { distToSegment, insideAny, type Pt } from '../shared/geometry.ts';
import { hash } from '../shared/hash.ts';
import type { Area } from '../shared/schema.ts';
import { tramTracks } from '../shared/tram.ts';
import type { Box } from './details.ts';
import { createRoads, linesNear } from './pavement.ts';
import { promenade } from './shore.ts';

type Street = Area['streets'][number];

const SIDEWALK = 1.7;
/** A sidewalk narrower than this is left out. */
const NARROW = 0.35;
export const SIDEWALK_TOP = 0.16;
const STEP = 1.5;
/** Around a bend there is a point at least every 12 degrees. */
const BEND = Math.PI / 15;
const CURB = 0.1;
const STONE = 1.2;
/** Paving goes on to the nearest wall, up to this far behind the sidewalk. */
const FILL = 9;
const FILL_STEP = 0.75;

/** A point on the edge of a road: the way out from the road, meters from the start, and how far the paving goes. */
type Edge = { p: Pt; n: Pt; s: number; part: number; wide: number; fill: number };
/** Raised paving with four corners: two along the road, then the two behind them. `s` is meters along the road at each end. */
export type Slab = { near: [Pt, Pt]; far: [Pt, Pt]; s: [number, number]; top: number; ends: [boolean, boolean] };

const out = ({ p, n }: Pick<Edge, 'p' | 'n'>, d: number): Pt => [p[0] + n[0] * d, p[1] + n[1] * d];
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const between = (a: Edge, b: Edge, t: number): Edge => {
  const n: Pt = [mix(a.n[0], b.n[0], t), mix(a.n[1], b.n[1], t)];
  const length = Math.hypot(...n) || 1;
  return {
    p: [mix(a.p[0], b.p[0], t), mix(a.p[1], b.p[1], t)], n: [n[0] / length, n[1] / length],
    s: mix(a.s, b.s, t), part: a.part, wide: mix(a.wide, b.wide, t), fill: mix(a.fill, b.fill, t),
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
    edge.push({ p, n, part, s: last ? last.s + Math.hypot(p[0] - last.p[0], p[1] - last.p[1]) : 0, wide: 0, fill: 0 });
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
    if (i === 1 && round[0]) arc(a, angle + (side * Math.PI) / 2, (-side * Math.PI) / 2, -1);
    const pieces = Math.max(1, Math.round(length / STEP));
    for (let k = 0; k <= pieces; k++) add([mix(a[0], b[0], k / pieces), mix(a[1], b[1], k / pieces)], n, i);
    const next = line[i + 1];
    if (next) {
      const ahead = Math.atan2(next[1] - b[1], next[0] - b[0]) + (side * Math.PI) / 2 - angle;
      const turn = Math.atan2(Math.sin(ahead), Math.cos(ahead));
      if (turn * side < 0) arc(b, angle, turn, -1);
    } else if (round[1]) arc(b, angle, (-side * Math.PI) / 2, -1);
  }
  return edge;
}

/** Says how far paving can go before it meets something. It ends just inside walls, so no gap shows. */
function createReach(area: Area, onRoad: (p: Pt, except: null, margin: number) => boolean, byTram: (p: Pt, within: number) => boolean) {
  const walled = insideAny(area.buildings.map((b) => b.outer));
  const paths = linesNear(area.streets.filter((s) => s.kind === 'foot'), (s) => s.width / 2);
  // The Corniche has its own paving.
  const walk = promenade(area);
  const open = insideAny([
    ...area.greens.map((g) => g.outer), ...area.squares.map((s) => s.outer), ...area.sea,
    ...Array.from({ length: walk.length / 3 }, (_, i) => walk.slice(i * 3, i * 3 + 3)),
  ]);
  const stops = (p: Pt) => open(p) || onRoad(p, null, 0.3) || byTram(p, 1.9) || paths(p).some(({ of, a, b }) => distToSegment(p, a, b) < of.width / 2);
  return (edge: Edge): number => {
    const at = (d: number) => out(edge, SIDEWALK + d);
    let before = 0;
    for (let d = FILL_STEP / 2; d <= FILL; d += FILL_STEP) {
      if (walled(at(d))) {
        const wall = lastGood(before, d, (t) => !walled(at(t)));
        // A narrow bit of garden can lie between the sidewalk and the wall.
        return open(at(wall / 2)) ? 0 : wall + 0.2;
      }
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
      Math.abs(mix(a[depth], b[depth], (e.s - a.s) / (b.s - a.s || 1)) - e[depth]) < 0.03);
    if (straight) continue;
    kept.push(run[i]!);
    from = i;
  }
  return kept;
}

/** Curb stones along a run, each a straight piece between two spots on the edge. */
function stones(run: readonly Edge[], road: Street): Box[] {
  const line = run.map((e) => out(e, CURB));
  const along = [0];
  for (let i = 1; i < line.length; i++) along.push(along[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
  const total = along.at(-1)!;
  const count = Math.max(1, Math.round(total / STONE));
  let k = 1;
  const spot = (s: number): Pt => {
    while (k < line.length - 1 && along[k]! < s) k++;
    const t = Math.min(1, (s - along[k - 1]!) / (along[k]! - along[k - 1]! || 1));
    return [mix(line[k - 1]![0], line[k]![0], t), mix(line[k - 1]![1], line[k]![1], t)];
  };
  const found: Box[] = [];
  for (let i = 0, a = spot(0); i < count; i++) {
    const b = spot((total * (i + 1)) / count);
    found.push({
      at: [(a[0] + b[0]) / 2, (SIDEWALK_TOP + 0.015) / 2, (a[1] + b[1]) / 2],
      size: [Math.hypot(b[0] - a[0], b[1] - a[1]) - (i < count - 1 ? 0.015 : -0.05), SIDEWALK_TOP + 0.015, 0.2],
      turn: Math.atan2(-(b[1] - a[1]), b[0] - a[0]), color: curbColor(road, i),
    });
    a = b;
  }
  return found;
}

/**
 * Raised sidewalks beside every road, with a stone curb and paving up to the walls. They follow the road's edge
 * and end exactly where another road begins. `lanes` are the straight parts, for people to walk on.
 */
export function sidewalks(area: Area): { slabs: Slab[]; fills: Slab[]; curbs: Box[]; lanes: { a: Pt; b: Pt }[] } {
  const { roads, onRoad, near } = createRoads(area);
  const tracks = linesNear(tramTracks(area).map((line) => ({ line })), () => 2);
  const byTram = (p: Pt, within: number) => tracks(p).some(({ a, b }) => distToSegment(p, a, b) < within);
  const reach = createReach(area, onRoad, byTram);
  const wet = insideAny(area.sea);
  const [slabs, fills, curbs, lanes]: [Slab[], Slab[], Box[], { a: Pt; b: Pt }[]] = [[], [], [], []];
  const key = (p: Pt) => p.join();
  const corners = new Map<string, Street[]>();
  for (const road of roads) for (const p of new Set(road.line.map(key))) corners.set(p, [...(corners.get(p) ?? []), road]);

  for (const [index, road] of roads.entries()) {
    const [first, last] = [road.line[0]!, road.line.at(-1)!];
    // Where roads meet end to end, one of the widest goes round the joint.
    const rounds = (p: Pt) => {
      const here = corners.get(key(p))!;
      return here.length > 1 && !here.some((o, i) => o.width === road.width && i < here.indexOf(road) && [o.line[0]!, o.line.at(-1)!].some((q) => key(q) === key(p)));
    };
    const closed = key(first) === key(last);
    const taken = (q: Pt) => near(q).some(({ of, a, b }) => distToSegment(q, a, b) < of.width / 2 - (of === road ? 0.05 : 0)) || wet(q) || byTram(q, 1.6);
    const width = (e: Edge): number => {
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
    const jumps = (a: Edge, b: Edge): Edge[] => {
      if (b.s - a.s < 0.06 || (Math.abs(a.fill - b.fill) < 0.4 && a.fill > 0 === b.fill > 0 && Math.abs(a.wide - b.wide) < 0.4)) return [];
      const half = measured(between(a, b, 0.5));
      return half.wide > 0 ? [...jumps(a, half), half, ...jumps(half, b)] : [];
    };
    const top = SIDEWALK_TOP - (index % 4) * 0.0015;

    for (const side of [1, -1] as const) {
      const edge = edgeOf(road, side, [rounds(first) || closed, rounds(last)]);
      const runs: Edge[][] = [];
      let run: Edge[] = [];
      const end = () => {
        if (run.length > 1 && run.at(-1)!.s - run[0]!.s > 0.3) runs.push(run);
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

      for (const points of runs) {
        const wide = simpler(points, 'wide');
        for (let i = 1; i < wide.length; i++) {
          const [a, b] = [wide[i - 1]!, wide[i]!];
          slabs.push({ near: [out(a, 0.15), out(b, 0.15)], far: [out(a, a.wide), out(b, b.wide)], s: [a.s, b.s], top, ends: [i === 1, i === wide.length - 1] });
        }
        const deep = simpler(points, 'fill');
        for (let i = 1; i < deep.length; i++) {
          const [a, b] = [deep[i - 1]!, deep[i]!];
          if (a.fill === 0 && b.fill === 0) continue;
          const [from, to] = [a, b].map((e) => e.wide) as [number, number];
          fills.push({
            near: [out(a, from), out(b, to)], far: [out(a, from + a.fill), out(b, to + b.fill)],
            s: [a.s, b.s], top: SIDEWALK_TOP - 0.008, ends: [i === 1, i === deep.length - 1],
          });
        }
        curbs.push(...stones(points, road));
        for (let i = 0, from = 0; i < points.length; i++) {
          const next = points[i + 1];
          const fits = (e: Edge | undefined) => e && e.part === points[from]!.part && e.part >= 0 && e.wide === SIDEWALK;
          if (fits(next) && fits(points[from])) continue;
          if (i > from) lanes.push({ a: out(points[from]!, 1.4), b: out(points[i]!, 1.4) });
          from = i + 1;
        }
      }
    }
  }
  return { slabs, fills, curbs, lanes };
}
