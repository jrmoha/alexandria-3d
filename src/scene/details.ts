import { distToLine, inRing, type Pt } from '../shared/geometry.ts';
import { shade, toNumber } from '../shared/facades.ts';
import { hash, pick } from '../shared/hash.ts';
import type { Area } from '../shared/schema.ts';
import type { Label } from './labels.ts';
import { REAL_SHOPS } from './shops/real.ts';
import { shoreEdges } from './shore.ts';
import { wallsOf } from './walls.ts';

/** A box standing at x, z with its middle at y. `turn` is around y, and `tilt` tips its front down. */
export type Box = {
  at: [x: number, y: number, z: number];
  size: [across: number, up: number, out: number];
  turn: number;
  tilt?: number;
  color: number;
  /** Glass mirrors the sky and the buildings around it. */
  glass?: boolean;
  /** Old paint on a shop front, or cloth that has hung in the sun and the rain. */
  worn?: 'paint' | 'cloth' | 'curtains' | 'concrete' | 'edge' | 'sign' | 'ink';
};
export type RoofItem = { at: [number, number, number]; turn: number; scale: number; color: number };

type Building = Area['buildings'][number];

/** Spots on a roof, away from its edge. */
function roofSpots(building: Building, count: number, salt: string, margin: number): Pt[] {
  const { outer, holes, id } = building;
  const xs = outer.map((p) => p[0]);
  const zs = outer.map((p) => p[1]);
  const [x0, z0] = [Math.min(...xs), Math.min(...zs)];
  const spots: Pt[] = [];
  for (let i = 0; i < count * 6 && spots.length < count; i++) {
    const p: Pt = [
      x0 + ((Math.max(...xs) - x0) * (hash(`${salt}/x/${i}/${id}`) % 1000)) / 1000,
      z0 + ((Math.max(...zs) - z0) * (hash(`${salt}/z/${i}/${id}`) % 1000)) / 1000,
    ];
    const clear = [outer, ...holes].every((r) => distToLine(p, [...r, r[0]!]) > margin);
    if (clear && inRing(p, outer) && !holes.some((h) => inRing(p, h))) spots.push(p);
  }
  return spots;
}

/** Spots just inside the roof edge, where dishes are seen from the street. */
function edgeSpots(b: Building): Pt[] {
  return wallsOf(b, []).filter((w) => w.length > 5).flatMap((w): Pt[] => {
    const key = `${b.id}/${w.seed}`;
    return Array.from({ length: Math.floor(w.length / 6) }, (_, i) => i).filter((i) => pick(`${key}/${i}`, 'edge-dish', 0, 9) < 4)
      .map((i): Pt => {
        const along = (i + 0.2 + pick(`${key}/${i}`, 'edge-at', 0, 60) / 100) * 6;
        return [w.a[0] + w.dir[0] * along - w.normal[0] * 0.75, w.a[1] + w.dir[1] * along - w.normal[1] * 0.75];
      })
      .filter((p) => inRing(p, b.outer) && !b.holes.some((h) => inRing(p, h)));
  });
}

const TANKS = [0xb9c0c2, 0xa7aeb0, 0xd9dcd8, 0x3f6f94, 0xc7c1b0];
const DISHES = [0xd9d8d2, 0xc4c3bc, 0xa8a59c];
const WOOD = [0x7d5a3a, 0x8d6a45, 0x6a5138];

/** A pigeon loft: a wooden cabin on legs, as on many roofs in Egypt. */
function loft([x, z]: Pt, y: number, turn: number): Box[] {
  const at = (across: number, up: number, out: number): Box['at'] => [
    x + Math.cos(turn) * across + Math.sin(turn) * out, y + up, z - Math.sin(turn) * across + Math.cos(turn) * out,
  ];
  return [
    ...[-0.9, 0.9].flatMap((a) => [-0.9, 0.9].map((b): Box => ({ at: at(a, 1, b), size: [0.12, 2, 0.12], turn, color: WOOD[2]! }))),
    { at: at(0, 3, 0), size: [2.1, 2, 2.1], turn, color: WOOD[0]! },
    ...[2.5, 3.1, 3.7].map((up): Box => ({ at: at(0, up, 0), size: [2.2, 0.08, 2.2], turn, color: WOOD[1]! })),
    { at: at(0, 2, 0), size: [2.7, 0.12, 2.7], turn, color: WOOD[1]! },
    { at: at(0, 4.05, 0), size: [2.4, 0.12, 2.4], turn, color: WOOD[2]! },
  ];
}

export function roofItems(buildings: readonly Building[]) {
  const tanks: RoofItem[] = [];
  const dishes: RoofItem[] = [];
  const rooms: Box[] = [];
  const lofts: Box[] = [];
  for (const b of buildings) {
    const item = ([x, z]: Pt, i: number, salt: string, colors: number[], up = 0): RoofItem => ({
      color: colors[pick(`${b.id}/${i}`, `${salt}c`, 0, colors.length - 1)]!,
      at: [x, b.height + up, z], turn: (pick(`${b.id}/${i}`, salt, 0, 628)) / 100, scale: pick(`${b.id}/${i}`, `${salt}s`, 85, 125) / 100,
    });
    tanks.push(...roofSpots(b, pick(b.id, 'tanks', 1, 4), 'tank', 1.4).map((p, i) => item(p, i, 'tank', TANKS)));
    dishes.push(...roofSpots(b, pick(b.id, 'dishes', 1, 6), 'dish', 0.8).map((p, i) => item(p, i, 'dish', DISHES)));
    dishes.push(...edgeSpots(b).map((p, i) => item(p, i, 'edge', DISHES, 0.55)));
    if (b.height < 26 && pick(b.id, 'loft', 0, 99) < 14) {
      const turn = wallsOf(b, [])[0]?.turn ?? 0;
      lofts.push(...roofSpots(b, 1, 'loft', 2.6).flatMap((p) => loft(p, b.height, turn)));
    }
    rooms.push(...roofSpots(b, 1, 'room', 3).map(([x, z]): Box => ({
      at: [x, b.height + 1.3, z], size: [3.4, 2.6, 3], turn: wallsOf(b, [])[0]?.turn ?? 0, color: shade(b.color, 0.9),
    })));
  }
  return { tanks, dishes, rooms, lofts };
}

const AWNINGS = [0x8f2f2a, 0x2c5b46, 0x27496d, 0xb5792b, 0x6b3a5b];
const CREAM = 0xeee3c8;

/** Striped awnings under some of the shop signs. */
export function awnings(signs: readonly Label[]): Box[] {
  return signs.flatMap((s) => {
    const real = REAL_SHOPS.get(s.id);
    if (s.kind !== 'shop' || (!real && pick(s.id, 'awning', 0, 9) > 2)) return [];
    const width = Math.max(2, s.maxWidth + 0.2);
    const stripes = Math.max(4, Math.round(width / 0.4));
    const [first, second] = real?.tiles ? ['#a4513c', '#8b4331'] : (real?.awning ?? []);
    const color = first ? toNumber(first) : AWNINGS[pick(s.id, 'awning-color', 0, AWNINGS.length - 1)]!;
    const other = first ? toNumber(second ?? first) : CREAM;
    // A tile roof sits above the sign, cloth hangs below it.
    const up = real?.tiles ? 0.52 : -0.66;
    return Array.from({ length: stripes }, (_, i): Box => {
      const along = ((i + 0.5) / stripes - 0.5) * width;
      return {
        at: [
          s.at[0] + Math.cos(s.turn) * along + Math.sin(s.turn) * 0.5, s.at[1] + up,
          s.at[2] - Math.sin(s.turn) * along + Math.cos(s.turn) * 0.5,
        ],
        size: [width / stripes, 0.04, 1.15], turn: s.turn, tilt: 0.4, color: i % 2 ? other : color, worn: real?.tiles ? 'paint' : 'cloth',
      };
    });
  });
}

/** A low wall on the water's edge. It stands on the sea side, so the walkway keeps its width. */
export function seaWall(area: Area): Box[] {
  return shoreEdges(area).flatMap(({ a, b, length, toSea: n }): Box[] => {
    const at = (up: number): Box['at'] => [(a[0] + b[0]) / 2 + n[0] * 0.2, up, (a[1] + b[1]) / 2 + n[1] * 0.2];
    const turn = Math.atan2(n[0], n[1]);
    return [
      { at: at(0.3), size: [length + 0.2, 0.8, 0.5], turn, color: 0xcabd9f },
      { at: at(0.74), size: [length + 0.3, 0.1, 0.66], turn, color: 0xe2d8bf },
    ];
  });
}

const ROCK = [0xb3a98f, 0xa79c83, 0xbfb59b, 0x9c927b];

/** Rows of big stone blocks going down into the water in front of the sea wall. */
export function seaSteps(area: Area): Box[] {
  return shoreEdges(area).flatMap(({ a, b, length, toSea: n }, e): Box[] => {
    const turn = Math.atan2(n[0], n[1]);
    const count = Math.max(1, Math.round(length / 2.1));
    return [0, 1, 2].flatMap((row) => Array.from({ length: count }, (_, i): Box => {
      const key = `block/${e}/${row}/${i}`;
      const t = (i + 0.5) / count;
      const out = 1.35 + row * 1.75;
      const top = 0.42 - row * 0.13 + pick(key, 'top', -4, 4) / 100;
      return {
        at: [a[0] + (b[0] - a[0]) * t + n[0] * out, top - 0.4, a[1] + (b[1] - a[1]) * t + n[1] * out],
        size: [length / count - 0.08, 0.8, 1.68], turn: turn + pick(key, 'turn', -3, 3) / 100, color: ROCK[pick(key, 'rock', 0, ROCK.length - 1)]!,
      };
    }));
  });
}
