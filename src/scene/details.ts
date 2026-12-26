import { distToLine, inRing, type Pt } from '../shared/geometry.ts';
import { shade } from '../shared/facades.ts';
import { hash, pick } from '../shared/hash.ts';
import type { Area } from '../shared/schema.ts';
import type { Label } from './labels.ts';
import { shoreEdges } from './shore.ts';
import { wallsOf } from './walls.ts';

/** A box standing at x, z with its middle at y. `turn` is around y, and `tilt` tips its front down. */
export type Box = {
  at: [x: number, y: number, z: number];
  size: [across: number, up: number, out: number];
  turn: number;
  tilt?: number;
  color: number;
};
export type RoofItem = { at: [number, number, number]; turn: number; scale: number };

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

export function roofItems(buildings: readonly Building[]) {
  const tanks: RoofItem[] = [];
  const dishes: RoofItem[] = [];
  const rooms: Box[] = [];
  for (const b of buildings) {
    const item = ([x, z]: Pt, i: number, salt: string): RoofItem => ({
      at: [x, b.height, z], turn: (pick(`${b.id}/${i}`, salt, 0, 628)) / 100, scale: pick(`${b.id}/${i}`, `${salt}s`, 85, 125) / 100,
    });
    tanks.push(...roofSpots(b, pick(b.id, 'tanks', 1, 4), 'tank', 1.4).map((p, i) => item(p, i, 'tank')));
    dishes.push(...roofSpots(b, pick(b.id, 'dishes', 1, 6), 'dish', 0.8).map((p, i) => item(p, i, 'dish')));
    rooms.push(...roofSpots(b, 1, 'room', 3).map(([x, z]): Box => ({
      at: [x, b.height + 1.3, z], size: [3.4, 2.6, 3], turn: wallsOf(b, [])[0]?.turn ?? 0, color: shade(b.color, 0.9),
    })));
  }
  return { tanks, dishes, rooms };
}

const AWNINGS = [0x8f2f2a, 0x2c5b46, 0x27496d, 0xb5792b, 0x6b3a5b];
const CREAM = 0xeee3c8;

/** Striped awnings under some of the shop signs. */
export function awnings(signs: readonly Label[]): Box[] {
  return signs.flatMap((s) => {
    if (s.kind !== 'shop' || pick(s.id, 'awning', 0, 9) > 2) return [];
    const width = Math.max(2, s.maxWidth + 0.2);
    const stripes = Math.max(4, Math.round(width / 0.4));
    const color = AWNINGS[pick(s.id, 'awning-color', 0, AWNINGS.length - 1)]!;
    return Array.from({ length: stripes }, (_, i): Box => {
      const along = ((i + 0.5) / stripes - 0.5) * width;
      return {
        at: [
          s.at[0] + Math.cos(s.turn) * along + Math.sin(s.turn) * 0.5, s.at[1] - 0.66,
          s.at[2] - Math.sin(s.turn) * along + Math.cos(s.turn) * 0.5,
        ],
        size: [width / stripes, 0.04, 1.15], turn: s.turn, tilt: 0.4, color: i % 2 ? CREAM : color,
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
