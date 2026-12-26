import { distToLine, inRing, type Pt } from '../shared/geometry.ts';
import { hash } from '../shared/hash.ts';
import type { Area } from '../shared/schema.ts';
import { distToTram } from '../shared/tram.ts';
import { createRoads } from '../scene/pavement.ts';

export const CAR_LENGTH = 4.1;
export const CAR_WIDTH = 1.7;
const WHEELBASE = 2.6;
const CRUISE = 7.5;
const LANE = 1.6;

export type Car = {
  from: number; to: number; done: number; speed: number;
  front: Pt; rear: Pt; blocked: number; bold: number; age: number;
};
export type Placed = { at: Pt; turn: number };

type Node = { at: Pt; next: { to: number; lane: number }[]; edge: boolean };

/** Points where roads bend or meet. Main roads are one-way in OSM, in the order of their points. */
export function roadGraph(area: Area): Node[] {
  const { minX, maxX, minZ, maxZ } = area.bounds;
  const nodes: Node[] = [];
  const ids = new Map<string, number>();
  const node = (at: Pt): number => {
    const key = `${at[0].toFixed(1)},${at[1].toFixed(1)}`;
    const known = ids.get(key);
    if (known !== undefined) return known;
    const edge = Math.min(at[0] - minX, maxX - at[0], at[1] - minZ, maxZ - at[1]) < 1;
    ids.set(key, nodes.length);
    return nodes.push({ at, next: [], edge }) - 1;
  };
  const walls = area.buildings.map(({ outer }) => {
    const [xs, zs] = [outer.map((p) => p[0]), outer.map((p) => p[1])];
    return { outer, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  });
  /** Some buildings stand closer than the road is wide. There, cars keep nearer to the middle. */
  const laneFor = (a: Pt, b: Pt, wanted: number): number => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dir: Pt = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    // Only buildings beside this piece of road can be in the way.
    const reach = wanted + 1.2;
    const near = walls.filter((w) =>
      w.x1 > Math.min(a[0], b[0]) - reach && w.x0 < Math.max(a[0], b[0]) + reach &&
      w.z1 > Math.min(a[1], b[1]) - reach && w.z0 < Math.max(a[1], b[1]) + reach);
    const blocked = (out: number) => {
      for (let d = 0; d <= length; d += Math.min(1, length / 2)) {
        const p: Pt = [a[0] + dir[0] * d - dir[1] * out, a[1] + dir[1] * d + dir[0] * out];
        if (near.some((w) => inRing(p, w.outer))) return true;
      }
      return false;
    };
    let lane = wanted;
    while (lane > 0 && (blocked(lane) || blocked(lane + 1.1))) lane -= 0.4;
    return Math.max(0, lane);
  };
  for (const { line, width, kind } of area.streets) {
    if (kind === 'foot' || width < 7) continue;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [node(line[i - 1]!), node(line[i]!)];
      if (a === b) continue;
      const lane = Math.max(LANE, width / 6);
      const [p, q] = [nodes[a]!.at, nodes[b]!.at];
      nodes[a]!.next.push({ to: b, lane: laneFor(p, q, lane) });
      if (kind !== 'major') nodes[b]!.next.push({ to: a, lane: laneFor(q, p, lane) });
    }
  }
  return nodes;
}

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

/** Cars that wander the road network, keep right, and stop for whatever is in front of them. */
export function createTraffic(area: Area, count: number) {
  const nodes = roadGraph(area);
  const random = seeded(7);
  const entries = nodes.flatMap((n, i) => (n.edge && n.next.length ? [i] : []));
  const starts = nodes.flatMap((n, i) => (n.next.length ? [i] : []));

  const lanePoint = (car: Car): { at: Pt; dir: Pt; length: number } => {
    const [a, b] = [nodes[car.from]!.at, nodes[car.to]!.at];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const dir: Pt = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const lane = nodes[car.from]!.next.find((n) => n.to === car.to)?.lane ?? LANE;
    // Right of travel, with x east and z south.
    return { at: [a[0] + dir[0] * car.done - dir[1] * lane, a[1] + dir[1] * car.done + dir[0] * lane], dir, length };
  };
  const place = (car: Car, from: number) => {
    const { next } = nodes[from]!;
    Object.assign(car, { from, to: next[Math.floor(random() * next.length)]!.to, done: 0, age: 0, blocked: 0 });
    const { at, dir } = lanePoint(car);
    car.front = at;
    car.rear = [at[0] - dir[0] * WHEELBASE, at[1] - dir[1] * WHEELBASE];
  };
  const cars = Array.from({ length: count }, (_, i): Car => {
    const car: Car = { from: 0, to: 0, done: 0, speed: 0, front: [0, 0], rear: [0, 0], blocked: 0, bold: 0, age: 9 };
    place(car, starts[Math.floor(((i + 0.5) / count) * starts.length)]!);
    car.age = 9;
    return car;
  });

  const heading = (car: Car): Pt => {
    const [x, z] = [car.front[0] - car.rear[0], car.front[1] - car.rear[1]];
    const l = Math.hypot(x, z) || 1;
    return [x / l, z / l];
  };
  const turnAt = (car: Car) => {
    const node = nodes[car.to]!;
    const { dir } = lanePoint(car);
    const choices = node.next.filter((n) => n.to !== car.from);
    if (!choices.length) {
      // The edge of the map: come back in somewhere else. A dead end: turn around.
      if (node.edge || !node.next.length) place(car, entries[Math.floor(random() * entries.length)]!);
      else Object.assign(car, { from: car.to, to: car.from, done: 0 });
      return;
    }
    const weights = choices.map((n) => {
      const p = nodes[n.to]!.at;
      const l = Math.hypot(p[0] - node.at[0], p[1] - node.at[1]) || 1;
      return Math.max(0.02, 1 + ((p[0] - node.at[0]) * dir[0] + (p[1] - node.at[1]) * dir[1]) / l);
    });
    let pick = random() * weights.reduce((a, b) => a + b, 0);
    const index = weights.findIndex((w) => (pick -= w) <= 0);
    Object.assign(car, { from: car.to, to: choices[Math.max(0, index)]!.to, done: 0 });
  };

  /** Free road ahead in meters, up to 12. */
  const gap = (car: Car, dir: Pt, others: readonly Pt[], reach: number) => {
    let best = 12;
    for (const [x, z] of others) {
      const [dx, dz] = [x - car.front[0], z - car.front[1]];
      const ahead = dx * dir[0] + dz * dir[1];
      if (ahead > 0 && ahead < best && Math.abs(dx * dir[1] - dz * dir[0]) < reach) best = ahead;
    }
    return best;
  };

  return {
    cars,
    placed: (car: Car): Placed => {
      const [x, z] = heading(car);
      return { at: [(car.front[0] + car.rear[0]) / 2, (car.front[1] + car.rear[1]) / 2], turn: Math.atan2(x, z) };
    },
    step: (dt: number, solid: readonly Pt[]) => {
      for (const car of cars) {
        const dir = heading(car);
        const same = cars.filter((o) => {
          const h = heading(o);
          return o !== car && h[0] * dir[0] + h[1] * dir[1] > -0.3;
        });
        const toCar = car.bold > 0 ? 12 : gap(car, dir, same.map((o) => o.rear), 1.7);
        const free = Math.min(toCar - 2.2, gap(car, dir, solid, 1.9) - 3);
        const room = Math.min(1, Math.max(0, (free - 0.5) / 6));
        const goal = room < 0.03 ? 0 : CRUISE * room;
        car.speed += Math.max(-9 * dt, Math.min(2.2 * dt, goal - car.speed));
        if (car.speed < 0.05 && goal === 0) car.speed = 0;
        // Two cars waiting for each other: one goes first.
        car.blocked = car.speed < 0.3 ? car.blocked + dt : 0;
        car.bold = car.blocked > 4 ? 3 : Math.max(0, car.bold - dt);
        car.age += dt;
        car.done += car.speed * dt;
        for (let i = 0; i < 20 && car.done >= lanePoint(car).length; i++) {
          const over = car.done - lanePoint(car).length;
          turnAt(car);
          car.done = over;
        }
        // The front chases the lane, and the back is pulled behind it. That gives smooth turns.
        const { at } = lanePoint(car);
        const k = Math.min(1, (car.speed * dt) / 2.5);
        car.front = [car.front[0] + (at[0] - car.front[0]) * k, car.front[1] + (at[1] - car.front[1]) * k];
        const back = heading(car);
        car.rear = [car.front[0] - back[0] * WHEELBASE, car.front[1] - back[1] * WHEELBASE];
      }
    },
  };
}

/** Parked cars, half on the sidewalk, on one side of the smaller streets. */
export function parkedCars(area: Area, lamps: readonly Pt[]): Placed[] {
  const { roads, onRoad } = createRoads(area);
  const parked: Placed[] = [];
  for (const road of roads) {
    if (road.kind !== 'minor' || road.width < 7) continue;
    const side = hash(`parking/${road.id}`) % 2 ? 1 : -1;
    for (let i = 1; i < road.line.length; i++) {
      const [a, b] = [road.line[i - 1]!, road.line[i]!];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dir: Pt = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      for (let d = 4; d < length - 4; d += CAR_LENGTH + 1.3) {
        if (hash(`parked/${road.id}/${i}/${d}`) % 100 > 55) continue;
        const out = side * (road.width / 2 + 0.2);
        const at: Pt = [a[0] + dir[0] * d - dir[1] * out, a[1] + dir[1] * d + dir[0] * out];
        const clear =
          !onRoad(at, road, 3) &&
          [-2, 0, 2].every((k) => {
            const p: Pt = [at[0] + dir[0] * k, at[1] + dir[1] * k];
            return area.buildings.every((w) => !inRing(p, w.outer) && distToLine(p, [...w.outer, w.outer[0]!]) > 1.75);
          }) &&
          lamps.every((l) => Math.hypot(l[0] - at[0], l[1] - at[1]) > 3) &&
          area.trees.every((t) => Math.hypot(t[0] - at[0], t[1] - at[1]) > 3) &&
          Math.hypot(area.spawn.at[0] - at[0], area.spawn.at[1] - at[1]) > 6 &&
          parked.every((p) => Math.hypot(p.at[0] - at[0], p.at[1] - at[1]) > CAR_LENGTH + 0.6) &&
          distToTram(at, area) >= 3.5;
        if (clear) parked.push({ at, turn: Math.atan2(dir[0], dir[1]) + (side < 0 ? Math.PI : 0) });
      }
    }
  }
  return parked;
}

/** The outline of a parked car, so you can't walk through it. */
export function carOutline({ at, turn }: Placed): Pt[] {
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x = 0, z = 0]): Pt => [
    at[0] + (x * CAR_WIDTH * c + z * CAR_LENGTH * s) / 2, at[1] + (-x * CAR_WIDTH * s + z * CAR_LENGTH * c) / 2,
  ]);
}
