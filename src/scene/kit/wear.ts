import type { Pt } from '../../shared/geometry.ts';
import { pick } from '../../shared/hash.ts';
import type { Box } from '../details.ts';
import type { Dressed } from '../geometry/buildings.ts';
import { type Wall, wallsOf } from '../walls.ts';
import type { Piece, StreetWork } from './street.ts';
import { houseNumber, streetFront } from './street.ts';

/** Rain marks, dirt, missing plaster and cables on the streets with the building kit, as in the photos of Saad Zaghloul Street listed in docs/reference/kit.md. */

/** `run` is rain that ran down, `bare` is plaster that came off, `paint` is one tenant's own paint, `dirt` rises from below. */
export type MarkKind = 'run' | 'bare' | 'paint' | 'dirt';
export type Mark = {
  kind: MarkKind;
  /** The lower corner at the start of the wall, and the way along the wall. */
  at: [x: number, y: number, z: number];
  dir: Pt;
  size: [across: number, up: number];
  /** 0 to 1. */
  strength: number;
  /** Two marks with other seeds never look the same. */
  seed: number;
  color: number;
  /** Where the mark starts, in window bays and floors, and how many it covers. It leaves out the windows in them. */
  cells: { from: [bay: number, floor: number]; size: [bays: number, floors: number]; window: [half: number, low: number, high: number] };
};
export type Cable = [x: number, y: number, z: number][];
export type Wear = { marks: Mark[]; cables: Cable[]; boxes: Omit<Box, 'turn'>[] };

const SOOT = 0x2a231b;
const DUST = 0x4a3f31;
/** Bare cement under the plaster. */
const CEMENT = [0x8a7d68, 0x776c5b, 0x978a72];
/** Houses with less wear than this get stains, but keep their plaster. */
const PEELS = 0.4;
/** In front of the painted wall, and behind everything that hangs on it. */
const OUT = 0.012;
const NO_WINDOW: Mark['cells'] = { from: [0, 0], size: [0, 0], window: [0, 0, 0] };

/** The first cable box of a wall, between the rain pipe and the head of the first window. */
const BESIDE_PIPE = 0.495;
/** In an inner corner the boxes of two walls would touch, so one of them moves over. */
const ASIDE = 0.06;

type Place = (along: number, up: number, out: number) => Piece['at'];
export type Weathered = {
  id: string; wall: Wall; wear: number; bays: number; floors: number; each: number; work: StreetWork; place: Place;
  window: [half: number, low: number, high: number];
  /** How far ribs and pillars stand out from the wall. Cables pass in front of them. */
  proud: number;
  /** Whether a rain pipe runs down near the wall's start. */
  pipe: boolean;
  /** Whether an old cornice hangs over the top of the wall. */
  eaves: boolean;
  /** Whether a cable may come down at the end of a run too, close to a window. */
  endsHang: boolean;
  /** Whether another wall with cables comes out toward the street where this one starts. */
  inner: boolean;
};

/** A number for the n-th mark of a wall that no other mark on the street has. */
const seedOf = (house: number, n: number, foot = false) => house * 8.3 + n * 0.37 + (foot ? 0.185 : 0);

/** What rain, sun and time did to the wall above the shops, and the cables on it. */
export function weather({ id, wall, wear, bays, floors, each, work, place, window, proud, pipe, eaves, endsHang, inner }: Weathered): Wear {
  const found: Wear = { marks: [], cables: [], boxes: [] };
  const bay = wall.length / bays;
  const height = floors * each;
  const house = `${id}/${wall.seed}`;
  const number = houseNumber(id, wall);
  const chance = (key: string, salt: string) => pick(`${house}/${key}`, salt, 0, 99) / 100;
  const mark = (kind: MarkKind, from: number, to: number, low: number, high: number, strength: number, color: number) => {
    const [a, b] = [Math.max(0, from), Math.min(wall.length, to)];
    if (b - a < 0.08 || high - low < 0.08) return;
    found.marks.push({
      kind, at: place(a, low, OUT), dir: wall.dir, size: [b - a, high - low], strength: Math.min(1, strength), seed: seedOf(number, found.marks.length), color,
      cells: { from: [a / bay, low / each], size: [(b - a) / bay, (high - low) / each], window },
    });
  };

  // One tenant's paint goes first, so the rain marks lie over it.
  if (work.tenant) {
    const { from, to, floor, color } = work.tenant;
    mark('paint', from, to, floor * each + 0.1, (floor + 1) * each - 0.06, 1, color);
  }
  // Rain runs down from the roof edge and from every ledge.
  mark('run', 0, wall.length, height - 0.46 - (1.1 + wear), height - 0.46, 0.35 + 0.5 * wear, SOOT);
  mark('run', 0, wall.length, height + 0.05, height + 0.8, 0.3 + 0.4 * wear, SOOT);
  for (let floor = 2; floor < floors; floor++) {
    if (wear <= PEELS) {
      // A calm wall has a few short stretches, and many clean ledges.
      if (chance(`${floor}`, 'dry') < 0.45) continue;
      const start = chance(`${floor}`, 'start') * wall.length * 0.8;
      mark('run', start, start + 1.2 + 3 * chance(`${floor}`, 'long'), floor * each - 0.45 - 0.9 * chance(`${floor}`, 'drop'), floor * each - 0.05, 0.35 + 0.3 * chance(`${floor}`, 'much'), SOOT);
      continue;
    }
    const drop = 0.9 + 1.1 * chance(`${floor}`, 'drop');
    mark('run', 0, wall.length, floor * each - 0.05 - drop, floor * each - 0.05, (0.25 + 0.6 * wear) * (0.6 + 0.4 * chance(`${floor}`, 'much')), SOOT);
  }
  // Dust lies on the ledge over the shops, and splashes up from it.
  if (floors > 1) mark('dirt', 0, wall.length, each + 0.1, each + 1.2 + 0.7 * wear, 0.35 + 0.5 * wear, SOOT);

  for (const [i, { from, to, up }] of work.shades.entries()) {
    const key = `balcony/${i}`;
    const drop = 1.5 + 1.3 * chance(key, 'drop');
    mark('run', from - 0.1, to + 0.1, up - drop, up, 0.5 + 0.45 * wear, SOOT);
    // Most water runs off at the two ends.
    for (const [side, end] of [from, to].entries()) {
      const wide = 0.35 + 0.35 * chance(`${key}/${side}`, 'wide');
      mark('run', end - wide / 2, end + wide / 2, up - drop - 0.6 - chance(`${key}/${side}`, 'more'), up, 0.6 + 0.4 * wear, SOOT);
    }
  }
  for (const [i, { along, up, wide }] of work.windows.entries()) {
    const key = `window/${i}`;
    for (const side of [-1, 1]) {
      const own = `${key}/${side}`;
      if (chance(own, 'dry') > (wear <= PEELS ? 0.12 : 0.45 + 0.5 * wear)) continue;
      const middle = along + side * (wide / 2 + 0.05);
      const half = 0.1 + 0.12 * chance(own, 'half');
      mark('run', middle - half, middle + half, up - 0.2 - 0.5 - 0.9 * chance(own, 'drop'), up - 0.2, 0.45 + 0.5 * wear, SOOT);
    }
    if (wear > PEELS && chance(key, 'bare') < 0.55 * wear) {
      const shift = (chance(key, 'shift') - 0.5) * wide * 0.6;
      const half = wide * (0.25 + 0.3 * chance(key, 'wide'));
      mark('bare', along + shift - half, along + shift + half, up - 0.25 - 0.25 - 0.4 * chance(key, 'deep'), up - 0.18, 1, CEMENT[pick(`${house}/${key}`, 'cement', 0, CEMENT.length - 1)]!);
    }
  }
  // Plaster also comes off at the roof edge and at the corners.
  const patches = wear > PEELS ? Math.round((wall.length / 5) * wear) : 0;
  for (let k = 0; k < patches; k++) {
    const key = `edge/${k}`;
    const along = chance(key, 'along') * wall.length;
    const half = 0.3 + 0.7 * chance(key, 'half');
    mark('bare', along - half, along + half, height - 0.46 - 0.25 - 0.4 * chance(key, 'deep'), height - 0.44, 1, CEMENT[k % CEMENT.length]!);
  }
  for (const side of [0, 1]) {
    // One patch per corner, so that they don't stand above each other.
    const key = `corner/${side}`;
    if (wear <= PEELS || chance(key, 'bare') > wear) continue;
    const wide = 0.3 + 0.7 * chance(key, 'wide');
    const low = (1 + chance(key, 'low') * (floors - 1.6)) * each + 0.15;
    mark('bare', side ? wall.length - wide : 0, side ? wall.length : wide, low, low + 0.5 + 1.4 * chance(key, 'tall'), 1, CEMENT[pick(`${house}/${key}`, 'cement', 0, CEMENT.length - 1)]!);
  }
  for (const [i, { along, up }] of work.units.entries()) {
    mark('run', along - 0.42, along + 0.42, up - 1 - 0.8 * chance(`unit/${i}`, 'drop'), up + 0.05, 0.75, SOOT);
  }

  // Too low for cables: they would touch the roof edge.
  if (floors < 3) return found;
  // Cables along the first floor, just under the balconies of the second. They stop at shops two floors tall and at
  // balconies that became a room, and every run has a box at both ends. In between they are clamped to the wall every few windows.
  const line = 2 * each - 0.3;
  /** They hang no lower than this, because open shutters reach that high. */
  const lowest = (1 + window[2]) * each + 0.08;
  const free: [from: number, to: number][] = [];
  // The six houses described by hand have no window head this close, and keep their boxes where they were.
  const first = (endsHang ? (pipe ? 0.7 : 0.35) : pipe ? BESIDE_PIPE : 0.32) + (inner && !endsHang && !pipe ? ASIDE : 0);
  let start = 0;
  // On a narrow wall the window head reaches almost to the corner.
  for (const { from, to } of [...work.covered, ...work.rooms, { from: wall.length, to: wall.length }].toSorted((a, b) => a.from - b.from)) {
    if (from - start > 1.5) free.push([start ? start + 0.35 : first, from - (from === wall.length && wall.length < 2.6 ? 0.3 : 0.35)]);
    start = Math.max(start, to);
  }
  const box = (along: number) => found.boxes.push({ at: place(along, line - 0.1, (proud + 0.14) / 2), size: [0.24, 0.34, proud + 0.14], color: 0x7c7a72 });
  const inBalcony = (along: number) => work.shades.some((s) => along > s.from - 0.15 && along < s.to + 0.15);
  for (const [r, [from, to]] of free.entries()) {
    const posts = [from];
    for (let i = Math.ceil(from / bay + 0.4); i * bay < to - 0.4 * bay; i += 1 + pick(`${house}/post/${r}/${i}`, 'far', 0, 2)) posts.push(i * bay);
    posts.push(to);
    let hung = false;
    for (const [k, along] of posts.entries()) {
      const ends = k === 0 || k === posts.length - 1;
      // Some posts have a cable that comes down from the roof edge.
      const key = `down/${r}/${k}`;
      // Never two beside each other, because they would look copied.
      const hangs: boolean = !hung && (endsHang || !ends) && chance(key, 'hangs') < 0.15 + 0.35 * wear && !inBalcony(along) && !work.units.some((u) => Math.abs(u.along - along) < 0.6);
      hung = hangs;
      if (ends || hangs) box(along);
      else found.boxes.push({ at: place(along, line - 0.045, (proud + 0.1) / 2), size: [0.05, 0.16, proud + 0.1], color: 0x4b4a46 });
      if (hangs) {
        const [top, low] = [height - (eaves ? 0.64 : 0.4), line];
        // Under a deep roof edge nothing hides the end, so it gets a clamp.
        if (eaves) found.boxes.push({ at: place(along, top, (proud + 0.16) / 2), size: [0.05, 0.1, proud + 0.16], color: 0x4b4a46 });
        const lean = (chance(key, 'lean') - 0.5) * 0.35;
        found.cables.push(Array.from({ length: 13 }, (_, i) => {
          const t = i / 12;
          return place(along + (lean + 0.05 * Math.sin(t * (9 + 12 * chance(key, 'bend')) + k)) * Math.sin(t * Math.PI), top + (low - top) * t, proud + 0.13 - 0.05 * t);
        }));
      }
      if (!k) continue;
      const before = posts[k - 1]!;
      for (const strand of wear < 0.5 ? [0] : [0, 1]) {
        const loose = (0.1 + 0.25 * chance(`sag/${strand}/${r}/${k}`, 'sag')) * Math.min(1.4, (along - before) / 4);
        const sag = Math.min(loose, line - strand * 0.09 - lowest);
        found.cables.push(Array.from({ length: 21 }, (_, i) => {
          // In front of the window heads in the middle. Points lie closer together near the ends, where it bends most.
          const t = (1 - Math.cos((i / 20) * Math.PI)) / 2;
          return place(before + (along - before) * t, line - strand * 0.09 - sag * 4 * t * (1 - t), proud + 0.06 + Math.max(0.05, 0.3 - proud) * Math.max(0, Math.sin(t * Math.PI)) ** 0.3);
        }));
      }
    }
  }
  return found;
}

/** Dirt at the foot of the walls, pillars, steps and doors, and on closed roller doors. */
export function streetDirt(dressed: readonly Dressed[], boxes: readonly Box[], pieces: readonly Piece[]): Mark[] {
  return dressed.flatMap(({ building, facade }) => wallsOf(building, []).flatMap((wall): Mark[] => {
    const front = streetFront(building.id, facade, wall);
    if (!front) return [];
    const number = houseNumber(building.id, wall);
    const wear = Math.min(1, facade.wear * front.wet);
    const spot = ([x, , z]: Piece['at']) => {
      const [dx, dz] = [x - wall.a[0], z - wall.a[1]];
      return { along: dx * wall.dir[0] + dz * wall.dir[1], out: dx * wall.normal[0] + dz * wall.normal[1] };
    };
    const dirt = (n: number, middle: number, wide: number, low: number, tall: number, out: number, strength: number): Mark => ({
      kind: 'dirt', dir: wall.dir, size: [wide, tall], strength, seed: seedOf(number, n, true), color: DUST, cells: NO_WINDOW,
      at: [wall.a[0] + wall.dir[0] * (middle - wide / 2) + wall.normal[0] * out, low, wall.a[1] + wall.dir[1] * (middle - wide / 2) + wall.normal[1] * out],
    });
    const onWall = (at: Piece['at'], turn: number) => {
      const { along, out } = spot(at);
      return Math.abs(turn - wall.turn) < 0.01 && along > 0 && along < wall.length && out > -0.05 && out < 0.5 ? { along, out } : null;
    };
    // Numbers stay small, so they are exact on the graphics card.
    let n = 0;
    const feet = boxes.flatMap(({ at, size, turn }) => {
      const here = onWall(at, turn);
      if (!here || at[1] - size[1] / 2 > 0.05) return [];
      return [dirt(++n, here.along, size[0], 0.02, Math.min(size[1] - 0.02, 0.5 + 0.7 * wear), here.out + size[2] / 2 + 0.004, 0.5 + 0.45 * wear)];
    });
    const doors = pieces.flatMap(({ kind, at, scale, turn }) => {
      const here = onWall(at, turn);
      if (!here || !(kind === 'shopfront/no-sign')) return [];
      return [dirt(++n, here.along, 3.5 * scale[0], at[1] + 0.02, 0.9 + 0.6 * wear, 0.076, 0.55 + 0.4 * wear)];
    });
    return [dirt(0, wall.length / 2, wall.length, 0.02, 1 + wear, OUT, 0.5 + 0.45 * wear), ...feet, ...doors];
  }));
}
