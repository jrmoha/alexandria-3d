import { distToLine, inRing, type Pt } from '../shared/geometry.ts';
import { hash } from '../shared/hash.ts';
import type { Area } from '../shared/schema.ts';
import { distToTram } from '../shared/tram.ts';
import type { Box } from './details.ts';
import { estimateWidth, type Label } from './labels.ts';
import { promenade } from './shore.ts';

type Street = Area['streets'][number];

const SIDEWALK = 1.7;
export const SIDEWALK_TOP = 0.16;
const PIECE = 1.5;
/** Paving goes on to the nearest wall, up to this far behind the sidewalk. */
const FILL = 9;
const FILL_STEP = 0.75;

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

/** Answers "is this point on a road?" quickly. */
export function createRoads(area: Area) {
  const roads = joinRoads(area.streets).map((s) => {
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

/** Says how far paving can go before it meets something. It ends just inside walls, so no gap shows. */
function createReach(area: Area, onRoad: (p: Pt, except: null, margin: number) => boolean) {
  const boxed = (ring: Pt[]) => {
    const xs = ring.map((p) => p[0]);
    const zs = ring.map((p) => p[1]);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    return (p: Pt) => p[0] >= x0 && p[0] <= x1 && p[1] >= z0 && p[1] <= z1 && inRing(p, ring);
  };
  const walls = area.buildings.map((b) => boxed(b.outer));
  const open = [...area.greens.map((g) => g.outer), ...area.squares.map((s) => s.outer), ...area.sea].map(boxed);
  const paths = area.streets.filter((s) => s.kind === 'foot').map(({ line, width }) => {
    const [xs, zs, half] = [line.map((p) => p[0]), line.map((p) => p[1]), width / 2];
    const [x0, x1, z0, z1] = [Math.min(...xs) - half, Math.max(...xs) + half, Math.min(...zs) - half, Math.max(...zs) + half];
    return (p: Pt) => p[0] > x0 && p[0] < x1 && p[1] > z0 && p[1] < z1 && distToLine(p, line) < half;
  });
  // The Corniche has its own paving.
  const walk = promenade(area);
  open.push(...Array.from({ length: walk.length / 3 }, (_, i) => boxed(walk.slice(i * 3, i * 3 + 3))));
  return (from: Pt, dir: Pt): number => {
    for (let d = FILL_STEP / 2; d <= FILL; d += FILL_STEP) {
      const p: Pt = [from[0] + dir[0] * d, from[1] + dir[1] * d];
      if (walls.some((inside) => inside(p))) return d + 0.2;
      if (open.some((inside) => inside(p)) || onRoad(p, null, 0.3) || distToTram(p, area) < 1.9 ||
        paths.some((onPath) => onPath(p))) return d - FILL_STEP / 2;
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

/** Raised sidewalks beside every road, left out where roads meet, with a stone curb and paving up to the walls. */
export function sidewalks(area: Area): { slabs: Box[]; curbs: Box[]; fills: Box[] } {
  const { roads, onRoad } = createRoads(area);
  const reach = createReach(area, onRoad);
  const fills: Box[] = [];
  const slabs: Box[] = [];
  const curbs: Box[] = [];
  for (const road of roads) {
    for (const side of [1, -1]) {
      const out = (p: Pt, dir: Pt, d: number): Pt => [p[0] - dir[1] * d * side, p[1] + dir[0] * d * side];
      const free = (p: Pt, dir: Pt) =>
        [0.1, SIDEWALK / 2, SIDEWALK].every((d) => {
          const q = out(p, dir, road.width / 2 + d);
          return !onRoad(q, road) && distToLine(q, road.line) > road.width / 2 - 0.05 &&
            !area.sea.some((s) => inRing(q, s)) && distToTram(q, area) >= 1.6;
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
        const stones = Math.max(1, Math.round(length / 1.2));
        for (let i = 0; i < stones; i++) {
          const along = ((i + 0.5) / stones - 0.5) * length;
          const stone = box(0.1, 0.2, SIDEWALK_TOP + 0.015, curbColor(road, i));
          const at: Box['at'] = [stone.at[0] + dir[0] * along, stone.at[1], stone.at[2] + dir[1] * along];
          if (onRoad([at[0], at[2]], null, -0.05)) continue;
          curbs.push({
            ...stone, at,
            size: [length / stones - (i < stones - 1 ? 0.015 : -0.05), stone.size[1], 0.2],
          });
        }
        // Behind the sidewalk, one strip per piece, joined where the wall stays equally far.
        const pieces = Math.max(1, Math.round(length / PIECE));
        const away: Pt = [-dir[1] * side, dir[0] * side];
        const depth = Array.from({ length: pieces }, (_, k) => {
          const t = (k + 0.5) / pieces;
          return reach(out([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], dir, road.width / 2 + SIDEWALK), away);
        });
        for (let k = 0, from = 0; k < pieces; k++) {
          if (k + 1 < pieces && depth[k + 1] === depth[k]) continue;
          if (depth[k]! > 0) {
            const t = (from + k + 1) / 2 / pieces;
            const [x, z] = out([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], dir, road.width / 2 + SIDEWALK + depth[k]! / 2);
            fills.push({
              at: [x, SIDEWALK_TOP / 2, z], size: [((k + 1 - from) / pieces) * length + 0.02, SIDEWALK_TOP, depth[k]!], turn, color: 0xffffff,
            });
          }
          from = k + 1;
        }
      }
    }
  }
  return { slabs, curbs, fills };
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
