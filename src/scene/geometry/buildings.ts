import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { type Facade, toNumber } from '../../shared/facades.ts';
import type { Pt } from '../../shared/geometry.ts';
import type { Area } from '../../shared/schema.ts';
import { floorsOf } from '../kit/front.ts';
import { bayCount, SHUTTER_LIMITS, windowOf } from '../kit/layout.ts';
import { streetFront } from '../kit/street.ts';
import { wallSeed, wind } from '../walls.ts';
import { triangulate } from './flat.ts';

type Building = Area['buildings'][number];
export type Dressed = { building: Building; facade: Facade };

const TILE = 180;
/** Marks surfaces without windows: roofs and very short walls. */
const PLAIN = -1;
const GROUND = { shops: 0, windows: 1, columns: 2 } as const;

/**
 * One geometry per 180 m tile, holding the walls and roofs of its buildings.
 * `facade` counts window bays along the wall and floors up it, so a wall always holds a whole
 * number of windows. Its third value numbers the walls, and the fourth is 1 on typical
 * fronts, where people repainted their own part.
 * `look` holds the window shape, shutter limits and round floors; `wood` and `trim` hold colors,
 * with the wear and the ground floor kind as their fourth value.
 */
export function buildingTiles(buildings: readonly Dressed[]): BufferGeometry[] {
  const tiles = new Map<string, Dressed[]>();
  for (const b of buildings) {
    const [x, z] = b.building.outer[0]!;
    const key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
    tiles.set(key, [...(tiles.get(key) ?? []), b]);
  }
  return [...tiles.values()].map(tileGeometry);
}

/** The walls and roofs of some buildings in one geometry. */
export function tileGeometry(buildings: readonly Dressed[]): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const facade: number[] = [];
  const look: number[] = [];
  const wood: number[] = [];
  const trim: number[] = [];
  const paint = new Color();
  const rgb = (hex: string) => paint.setHex(toNumber(hex)).toArray() as [number, number, number];

  for (const { building: b, facade: f } of buildings) {
    const wall = rgb(f.wall);
    const roof = wall.map((c, i) => c * 0.35 + [0.27, 0.25, 0.215][i]!);
    const { floors } = floorsOf(b, f);
    const own = f.source === 'typical' ? 1 : 0;
    const [closed, open] = SHUTTER_LIMITS[f.shutters];
    const window = windowOf(f);
    // Round floors as a sum of powers of two, so one number tells the shader which floors they are.
    const round = f.round.reduce((sum, floor) => sum + 2 ** floor, 0);
    const looks = [window.half, f.windows === 'wide' ? 1 : f.stripes ? 2 : 0, closed * 16 + open, round];
    const woods = [...rgb(f.shutter), f.wear];
    const trims = [...rgb(f.trim), GROUND[f.ground]];
    // The kit's shutters are always there, so nothing is painted behind them. Wide windows get none from the kit.
    const bare = f.windows === 'wide' ? looks : looks.with(2, 0);
    const vertex = (x: number, y: number, z: number, n: number[], c: number[], fa: number[], shape = looks) => {
      position.push(x, y, z);
      normal.push(...n);
      color.push(...c);
      facade.push(...fa);
      look.push(...shape);
      wood.push(...woods);
      trim.push(...trims);
    };

    for (const [r, ring] of [wind(b.outer, true), ...b.holes.map((h) => wind(h, false))].entries()) {
      ring.forEach(([ax, az], i) => {
        const [bx, bz] = ring[(i + 1) % ring.length]!;
        const length = Math.hypot(bx - ax, bz - az);
        if (length < 0.01) return;
        const bays = bayCount(length, f.bay);
        const seed = wallSeed(b.id, i) + r * 41;
        const out = [(bz - az) / length, 0, -(bx - ax) / length] as const;
        const onStreet = streetFront(b.id, f, { a: [ax, az], dir: [(bx - ax) / length, (bz - az) / length], normal: [out[0], out[2]], length });
        const corners: [Pt, number, number, number][] = [
          [[ax, az], 0, 0, 0], [[bx, bz], b.height, bays, floors], [[bx, bz], 0, bays, 0],
          [[ax, az], 0, 0, 0], [[ax, az], b.height, 0, floors], [[bx, bz], b.height, bays, floors],
        ];
        for (const [[x, z], y, bay, floor] of corners) {
          vertex(x, y, z, [...out], wall, [bays ? bay : PLAIN, bays ? floor : PLAIN, seed, own], onStreet ? bare : looks);
        }
      });
    }
    for (const [x, z] of triangulate(b)) vertex(x, b.height, z, [0, 1, 0], roof, [PLAIN, PLAIN, 0, own]);
  }
  const geometry = new BufferGeometry();
  const set = (name: string, list: number[], size: number) => geometry.setAttribute(name, new Float32BufferAttribute(list, size));
  set('position', position, 3);
  set('normal', normal, 3);
  set('color', color, 3);
  set('facade', facade, 4);
  set('look', look, 4);
  set('wood', wood, 4);
  set('trim', trim, 4);
  return geometry;
}
