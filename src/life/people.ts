import { distToLine, inRing, insideAny, nearBox, type Pt } from '../shared/geometry.ts';
import { hash } from '../shared/hash.ts';
import type { Area } from '../shared/schema.ts';
import { GROUNDS } from '../scene/groundsPlace.ts';
import { sidewalks } from '../scene/sidewalks.ts';
import { shoreEdges } from '../scene/shore.ts';
import type { Placed } from './traffic.ts';

export type Walker = { a: Pt; b: Pt; length: number; speed: number; start: number; ground: number };

/** People who stroll back and forth on straight, clear stretches of sidewalk and along the Corniche. */
export function walkers(area: Area, count: number, parked: readonly Pt[][] = []): Walker[] {
  // Shapes farther away than this from a point can't be in its way.
  const boxed = (ring: Pt[], margin: number) => {
    const [xs, zs] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
    const [x0, x1, z0, z1] = [Math.min(...xs) - margin, Math.max(...xs) + margin, Math.min(...zs) - margin, Math.max(...zs) + margin];
    const closed = [...ring, ring[0]!];
    return (p: Pt) => p[0] >= x0 && p[0] <= x1 && p[1] >= z0 && p[1] <= z1 && (inRing(p, ring) || distToLine(p, closed) <= margin);
  };
  const solid = [...area.buildings.map((b) => boxed(b.outer, 0.35)), ...parked.map((o) => boxed([...o], 0.25))];
  const clear = (p: Pt) =>
    !area.sea.some((s) => inRing(p, s)) &&
    !solid.some((touches) => touches(p)) &&
    area.trees.every((t) => Math.hypot(t[0] - p[0], t[1] - p[1]) > 0.8);
  const paths: { a: Pt; b: Pt; length: number; ground: number }[] = [];
  const add = (a: Pt, b: Pt, ground: number) => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 12) return;
    const steps = Math.ceil(length);
    for (let i = 0; i <= steps; i++) {
      if (!clear([a[0] + ((b[0] - a[0]) * i) / steps, a[1] + ((b[1] - a[1]) * i) / steps])) return;
    }
    paths.push({ a, b, length, ground });
  };
  for (const { a, b } of sidewalks(area).lanes) add(a, b, 0.16);
  for (const { a, b, toSea } of shoreEdges(area)) {
    for (const inland of [1.6, 3]) {
      add([a[0] - toSea[0] * inland, a[1] - toSea[1] * inland], [b[0] - toSea[0] * inland, b[1] - toSea[1] * inland], 0.03);
    }
  }
  const total = paths.reduce((sum, p) => sum + p.length, 0);
  // Longer paths get more people.
  return paths.length === 0 ? [] : Array.from({ length: count }, (_, i): Walker => {
    let d = ((i + 0.5) / count) * total;
    const path = paths.find((p) => (d -= p.length) <= 0) ?? paths[0]!;
    const dice = hash(`walker/${i}`);
    return { ...path, speed: 0.9 + (dice % 60) / 100, start: ((dice >>> 8) % 1000) / 1000 * path.length * 2 };
  });
}

export function walkerAt({ a, b, length, speed, start }: Walker, seconds: number): Placed {
  const s = (start + seconds * speed) % (length * 2);
  const back = s > length;
  const t = (back ? length * 2 - s : s) / length;
  return {
    at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t],
    turn: Math.atan2(b[0] - a[0], b[1] - a[1]) + (back ? Math.PI : 0),
  };
}

/** Benches facing the sea along the Corniche, and beside the garden paths and the campus roads. */
export function benches(area: Area): Placed[] {
  const found: Placed[] = [];
  const add = (at: Pt, turn: number) => {
    const clear =
      found.every((f) => Math.hypot(f.at[0] - at[0], f.at[1] - at[1]) > 9) &&
      !area.sea.some((s) => inRing(at, s)) &&
      area.trees.every((t) => Math.hypot(t[0] - at[0], t[1] - at[1]) > 1.3) &&
      area.streets.every((s) => distToLine(at, s.line) > s.width / 2 + 0.25);
    if (clear) found.push({ at, turn });
  };
  for (const { a, b, length, toSea } of shoreEdges(area)) {
    for (let d = 4; d < length; d += 16) {
      const [x, z] = [a[0] + ((b[0] - a[0]) * d) / length, a[1] + ((b[1] - a[1]) * d) / length];
      add([x - toSea[0] * 4.6, z - toSea[1] * 4.6], Math.atan2(toSea[0], toSea[1]));
    }
  }
  for (const { line, width, kind } of area.streets) {
    if (kind !== 'foot') continue;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dir: Pt = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      for (let d = 3; d < length - 2; d += 12) {
        const out = width / 2 + 0.6;
        const at: Pt = [a[0] + dir[0] * d - dir[1] * out, a[1] + dir[1] * d + dir[0] * out];
        if (area.greens.some((g) => inRing(at, g.outer))) add(at, Math.atan2(dir[1], -dir[0]));
      }
    }
  }
  // On the grounds of the campus and the school, behind the sidewalk and facing the road.
  const yard = insideAny([...GROUNDS.values()].filter((g) => g.kind === 'yard').map((g) => g.outer));
  const walls = area.buildings.map((b) => ({ ring: [...b.outer, b.outer[0]!], near: nearBox(b.outer, 1) }));
  for (const { line, width } of area.streets) {
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dir: Pt = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      for (let d = 9, k = 0; d < length - 2; d += 18, k++) {
        const side = k % 2 ? 1 : -1;
        const out = (width / 2 + 2.4) * side;
        const at: Pt = [a[0] + dir[0] * d - dir[1] * out, a[1] + dir[1] * d + dir[0] * out];
        if (yard(at) && walls.every((w) => !w.near(at) || (!inRing(at, w.ring) && distToLine(at, w.ring) > 0.9))) add(at, Math.atan2(dir[1] * side, -dir[0] * side));
      }
    }
  }
  // The spot is clear of roads, but at a sharp corner a foot could still stand on one.
  const roads = area.streets.filter((s) => s.kind !== 'foot');
  const feet = ({ at: [x, z], turn }: Placed) => [-0.9, 0.9].flatMap((u) => [-0.3, 0.3].map((o): Pt => [x + Math.cos(turn) * u + Math.sin(turn) * o, z - Math.sin(turn) * u + Math.cos(turn) * o]));
  return found.filter((bench) => feet(bench).every((p) => roads.every((s) => distToLine(p, s.line) > s.width / 2)));
}

/** How high a bench stands: on the raised paving under its middle, or on lawns and squares. */
export function benchFloor(area: Area, at: Pt): number {
  const { slabs, fills } = sidewalks(area);
  const under = [...slabs, ...fills].filter(({ near: [a, b], far: [d, c] }) => inRing(at, [a, b, c, d]));
  return Math.max(0.05, ...under.map((s) => Math.max(...s.tops)));
}
