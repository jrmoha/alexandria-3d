import { distToLine, inRing, type Pt } from '../shared/geometry.ts';
import { hash, pick } from '../shared/hash.ts';
import type { Area } from '../shared/schema.ts';
import { bayCount, FLOOR } from './geometry/buildings.ts';
import type { Label } from './labels.ts';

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

const shade = (hex: number, by: number) =>
  [16, 8, 0].reduce((sum, bit) => sum + (Math.min(255, Math.round(((hex >> bit) & 255) * by)) << bit), 0);

export type Wall = { a: Pt; dir: Pt; normal: Pt; length: number; turn: number; open: boolean };

/** Walls with their outward direction. `open` means no other building stands right in front. */
export function wallsOf(building: Building, others: readonly Building[]): Wall[] {
  const ring = building.outer;
  return ring.flatMap((a, i): Wall[] => {
    const b = ring[(i + 1) % ring.length]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.5) return [];
    const dir: Pt = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const side: Pt = [dir[1], -dir[0]];
    const middle: Pt = [(a[0] + b[0]) / 2 + side[0] * 0.01, (a[1] + b[1]) / 2 + side[1] * 0.01];
    const normal: Pt = inRing(middle, ring) ? [-side[0], -side[1]] : side;
    const open = [0.05, 0.35, 0.65, 0.95].every((t) =>
      [0.4, 1.4].every((d) => {
        const p: Pt = [a[0] + dir[0] * length * t + normal[0] * d, a[1] + dir[1] * length * t + normal[1] * d];
        return !others.some((o) => inRing(p, o.outer));
      }),
    );
    return [{ a, dir, normal, length, turn: Math.atan2(normal[0], normal[1]), open }];
  });
}

const RAIL = 0x2c302f;
const BALCONY_OUT = 0.95;

function balcony(place: (along: number, up: number, out: number) => Box['at'], along: number, floor: number, width: number, turn: number, wall: number, solid: boolean): Box[] {
  const y = floor * FLOOR;
  const slab: Box = { at: place(along, y + 0.06, BALCONY_OUT / 2), size: [width, 0.14, BALCONY_OUT], turn, color: shade(wall, 1.04) };
  if (solid) {
    const color = shade(wall, 0.96);
    return [
      slab,
      { at: place(along, y + 0.58, BALCONY_OUT - 0.05), size: [width, 0.92, 0.1], turn, color },
      ...[-1, 1].map((s): Box => ({
        at: place(along + s * (width / 2 - 0.05), y + 0.58, BALCONY_OUT / 2), size: [0.1, 0.92, BALCONY_OUT], turn, color,
      })),
    ];
  }
  const posts = Math.max(3, Math.round(width / 0.95));
  return [
    slab,
    { at: place(along, y + 1.05, BALCONY_OUT - 0.04), size: [width, 0.05, 0.05], turn, color: RAIL },
    ...[-1, 1].map((s): Box => ({
      at: place(along + s * (width / 2 - 0.03), y + 1.05, BALCONY_OUT / 2), size: [0.05, 0.05, BALCONY_OUT], turn, color: RAIL,
    })),
    ...Array.from({ length: posts }, (_, i): Box => ({
      at: place(along - width / 2 + 0.03 + (i * (width - 0.06)) / (posts - 1), y + 0.6, BALCONY_OUT - 0.04),
      size: [0.035, 0.9, 0.035], turn, color: RAIL,
    })),
  ];
}

/** Balconies, AC units, ledges and roof edges for one building. */
export function facadeBoxes(building: Building, others: readonly Building[]): Box[] {
  const { id, color, height } = building;
  const boxes: Box[] = [];
  const floors = Math.max(1, Math.round(height / FLOOR));
  const pattern = pick(id, 'balcony', 0, 4);
  const solid = pick(id, 'rail', 0, 1) === 0;
  for (const [n, wall] of wallsOf(building, others).entries()) {
    const { a, dir, normal, length, turn, open } = wall;
    const place = (along: number, up: number, out: number): Box['at'] => [
      a[0] + dir[0] * along + normal[0] * out, up, a[1] + dir[1] * along + normal[1] * out,
    ];
    boxes.push({ at: place(length / 2, height + 0.4, -0.1), size: [length, 0.8, 0.2], turn, color: shade(color, 0.97) });
    if (!open) continue;
    boxes.push(
      { at: place(length / 2, height - 0.12, 0.16), size: [length + 0.3, 0.3, 0.34], turn, color: shade(color, 1.08) },
      { at: place(length / 2, 3.42, 0.08), size: [length + 0.1, 0.13, 0.18], turn, color: shade(color, 1.06) },
    );
    const bays = bayCount(length);
    if (length < 5) continue;
    const bay = length / bays;
    for (let i = 0; i < bays; i++) {
      const along = (i + 0.5) * bay;
      const column =
        pattern === 1 ? i % 2 === 0 : pattern === 2 ? i % 3 === 1 : pattern === 3 ? i === 0 || i === bays - 1 : pattern === 4 && i % 4 < 2;
      const room = column && [-0.45, 0, 0.45].every((k) =>
        [0.3, BALCONY_OUT + 0.1].every((out) => {
          const [x, , z] = place(along + k * bay, 0, out);
          return !others.some((o) => inRing([x, z], o.outer));
        }));
      for (let floor = 2; floor < floors; floor++) {
        const dice = hash(`${id}/${n}/${i}/${floor}`) % 100;
        if (room) boxes.push(...balcony(place, along, floor, bay * 0.86, turn, color, solid));
        else if (dice < 14) {
          boxes.push({ at: place(along + bay * 0.12, floor * FLOOR + 0.3, 0.2), size: [0.8, 0.5, 0.34], turn, color: 0xd5d6d0 });
        }
      }
    }
  }
  return boxes;
}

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
    if (s.at[1] > 3 || pick(s.id, 'awning', 0, 9) > 5) return [];
    const width = Math.max(2, s.maxWidth + 0.2);
    const stripes = Math.max(4, Math.round(width / 0.4));
    const color = AWNINGS[pick(s.id, 'awning-color', 0, AWNINGS.length - 1)]!;
    return Array.from({ length: stripes }, (_, i): Box => {
      const along = ((i + 0.5) / stripes - 0.5) * width;
      return {
        at: [
          s.at[0] + Math.cos(s.turn) * along + Math.sin(s.turn) * 0.5, 2.36,
          s.at[2] - Math.sin(s.turn) * along + Math.cos(s.turn) * 0.5,
        ],
        size: [width / stripes, 0.04, 1.15], turn: s.turn, tilt: 0.4, color: i % 2 ? CREAM : color,
      };
    });
  });
}

/** A low wall on the water's edge. It stands on the sea side, so the walkway keeps its width. */
export function seaWall(area: Area): Box[] {
  const { minX, maxX, minZ, maxZ } = area.bounds;
  const onEdge = ([x, z]: Pt) =>
    [x - minX, x - maxX, z - minZ, z - maxZ].some((d) => Math.abs(d) < 0.02);
  return area.sea.flatMap((ring) =>
    ring.flatMap((a, i): Box[] => {
      const b = ring[(i + 1) % ring.length]!;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if ((onEdge(a) && onEdge(b)) || length < 0.05) return [];
      const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      const probe: Pt = [(a[0] + b[0]) / 2 - uz * 0.1, (a[1] + b[1]) / 2 + ux * 0.1];
      const toSea = inRing(probe, ring) ? 1 : -1;
      const n: Pt = [-uz * toSea, ux * toSea];
      const at = (up: number): Box['at'] => [(a[0] + b[0]) / 2 + n[0] * 0.2, up, (a[1] + b[1]) / 2 + n[1] * 0.2];
      const turn = Math.atan2(n[0], n[1]);
      return [
        { at: at(0.3), size: [length + 0.2, 0.8, 0.5], turn, color: 0xcabd9f },
        { at: at(0.74), size: [length + 0.3, 0.1, 0.66], turn, color: 0xe2d8bf },
      ];
    }),
  );
}
