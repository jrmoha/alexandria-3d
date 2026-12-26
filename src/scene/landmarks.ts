import { type Facade, shade, toNumber } from '../shared/facades.ts';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import type { Box } from './details.ts';
import type { Dressed } from './geometry/buildings.ts';
import type { Front, Part } from './kit/front.ts';
import { type Wall, wallsOf } from './walls.ts';

type Building = Area['buildings'][number];

const CECIL = 'way/110658142';
const TOWER = 'way/1284300574';

const between = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** The tower at 43 Saad Zaghloul St has a lower block on the street side. Both together keep the real outline. */
export function stepped(dressed: Dressed): Dressed[] {
  const { building, facade } = dressed;
  if (building.id !== TOWER || building.outer.length !== 4) return [dressed];
  const [a, b, c, d] = building.outer as [Pt, Pt, Pt, Pt];
  const [bc, ad] = [between(b, c, 0.45), between(a, d, 0.45)];
  return [
    { facade, building: { ...building, outer: [a, b, bc, ad], height: 40 } },
    { facade, building: { ...building, outer: [ad, bc, c, d] } },
  ];
}

/** What makes a few buildings special, seen in the photos listed in docs/reference/buildings.md. */
export function landmarkDetails(building: Building, facade: Facade): Front {
  const front: Front = { boxes: [], parts: [], shades: [] };
  if (building.id === CECIL) for (const wall of wallsOf(building, [])) cecil(front, building, facade, wall);
  if (building.id === TOWER) for (const wall of wallsOf(building, [])) fins(front, building, facade, wall);
  return front;
}

function tools({ boxes, parts }: Front, { a, dir, normal, turn }: Wall) {
  const place = (along: number, up: number, out: number): Box['at'] => [
    a[0] + dir[0] * along + normal[0] * out, up, a[1] + dir[1] * along + normal[1] * out,
  ];
  return {
    slab: (along: number, up: number, out: number, size: Box['size'], color: number, tilt = 0) =>
      boxes.push({ at: place(along, up, out), size, turn, color, tilt }),
    add: (kind: Part['kind'], along: number, up: number, out: number, scale: Part['scale'], color: number) =>
      parts.push({ kind, at: place(along, up, out), scale, turn, color }),
  };
}

/** Thin upright ribs between the windows. */
function fins(front: Front, { height }: Building, { trim }: Facade, wall: Wall) {
  const { slab } = tools(front, wall);
  const bays = Math.max(1, Math.round(wall.length / 3.4));
  for (let i = 0; i <= bays; i++) {
    slab((i * wall.length) / bays, height / 2 + 2.4, 0.12, [0.22, height - 3.6, 0.3], shade(toNumber(trim), 1.04));
  }
}

const TILES = 0xa4513c;
const IRON = 0x1f2122;
const GOLD = 0xb08d3e;
const CORNER = 6;
/** Red, white and black, then plain hotel flags. Each is a stack of stripes. */
const FLAGS = [[0xb3202a, 0xf2f0ea, 0x17181a], [0x6f9fd0, 0x6f9fd0, 0xd9c23c], [0x2a2c4a, 0x2a2c4a, 0x2a2c4a], [0xece9e2, 0xece9e2, 0xece9e2]];

/** Cecil Hotel: a block on every corner, and between them a columned top floor under a red tile roof. */
function cecil(front: Front, { height, outer }: Building, facade: Facade, wall: Wall) {
  const { slab, add } = tools(front, wall);
  const { length } = wall;
  const [paint, trim] = [toNumber(facade.wall), toNumber(facade.trim)];
  const each = height / 6;
  const top = height - each;

  for (const [start, end] of [[0, CORNER], [length - CORNER, length]] as const) {
    const middle = (start + end) / 2;
    slab(middle, height + 0.95, -0.3, [CORNER, 1.9, 0.6], paint);
    slab(middle, height + 1.75, 0.08, [CORNER + 0.2, 0.16, 0.34], trim);
    const crests = 6;
    for (let k = 0; k < crests; k++) add('crest', start + ((k + 0.5) * CORNER) / crests, height + 1.85, 0.05, [CORNER / crests, 1.15, 1], trim);
    // A stone band around the big arch of the top window.
    slab(middle, top - 0.05, 0.05, [CORNER, 0.12, 0.14], trim);
  }

  const span = length - CORNER * 2;
  slab(length / 2, height - 0.42, 0.62, [span, 0.12, 1.5], TILES, 0.42);
  for (let k = 0; k < Math.floor(span / 0.5); k++) {
    slab(CORNER + (k + 0.5) * 0.5, height - 0.36, 0.62, [0.1, 0.1, 1.5], shade(TILES, 0.84), 0.42);
  }
  const groups = Math.max(2, Math.round(span / 3.4));
  for (let g = 0; g <= groups; g++) {
    for (const by of [-0.42, 0, 0.42]) {
      const along = CORNER + (g * span) / groups + by;
      if (along > CORNER && along < length - CORNER) add('column', along, top + 1, 0.86, [0.2, each - 1.65, 0.2], trim);
    }
  }
  slab(length / 2, top + 0.92, 0.86, [span, 0.16, 0.3], trim);

  // Grooves in the lower two floors, like big stone blocks.
  for (let y = 0.75; y < each * 2 - 0.2; y += 0.62) slab(length / 2, y, 0.004, [length, 0.035, 0.02], shade(paint, 0.78));

  // The entrance is in the middle of the side that faces the square.
  const [x, z] = [wall.normal[0], wall.normal[1]];
  const east = wallsOf({ outer } as Building, []).reduce((best, w) => (w.normal[0] > best.normal[0] ? w : best));
  if (Math.abs(east.normal[0] - x) > 1e-6 || Math.abs(east.normal[1] - z) > 1e-6) return;
  const door = length / 2;
  slab(door, 1.75, 0.06, [3.1, 3.5, 0.16], trim);
  slab(door, 1.65, 0.1, [2.5, 3.3, 0.14], 0x1a1614);
  slab(door, 2.35, 0.18, [2.5, 0.5, 0.04], 0x0f0f10);
  slab(door, 2.35, 0.2, [1.7, 0.16, 0.03], GOLD);
  for (const s of [-1, 1]) {
    slab(door + s * 0.05, 1.05, 0.19, [0.03, 1.5, 0.04], GOLD);
    slab(door + s * 1.7, 2.75, 0.55, [0.34, 0.75, 0.34], IRON);
    slab(door + s * 1.7, 2.75, 0.55, [0.24, 0.5, 0.38], 0xd9c48a);
    for (const k of [1, 2]) slab(door + s * k * 2.6, 3.35, 0.75, [0.08, 0.1, 1.5], IRON, -0.5);
  }
  slab(door, 3.84, 1.25, [11, 0.1, 2.5], IRON);
  slab(door, 3.96, 2.48, [11.1, 0.42, 0.08], IRON);
  for (let k = 0; k < 11; k++) slab(door + k - 5, 3.96, 2.53, [0.26, 0.2, 0.03], GOLD);
  FLAGS.forEach((stripes, i) => {
    const along = door - 2.4 + i * 1.6;
    slab(along, 5.7, 1.35, [0.05, 0.05, 2.5], 0xc9c9c4, -0.75);
    stripes.forEach((color, k) => slab(along, 6.1 - k * 0.4, 1.95 - k * 0.06, [0.03, 0.42, 0.95], color));
  });
}
