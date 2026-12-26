import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { hash } from '../../shared/hash.ts';
import type { Pt } from '../../shared/geometry.ts';
import type { Area } from '../../shared/schema.ts';
import { storeys } from '../../shared/storeys.ts';
import { triangulate } from './flat.ts';

type Building = Area['buildings'][number];

const TILE = 125;
/** Window bays along a wall. Walls under 2 m stay plain. */
export const bayCount = (length: number) => (length < 2 ? 0 : Math.max(1, Math.round(length / 3.4)));
/** Marks surfaces without windows: roofs and very short walls. */
const PLAIN = -1;

const signedArea = (ring: readonly Pt[]) =>
  ring.reduce((sum, [x, z], i) => {
    const [nx, nz] = ring[(i + 1) % ring.length]!;
    return sum + x * nz - nx * z;
  }, 0) / 2;

const wind = (ring: Pt[], positive: boolean) => (signedArea(ring) > 0 === positive ? ring : ring.toReversed());

/**
 * One geometry per 125 m tile, holding the walls and roofs of its buildings.
 * The `facade` attribute counts window bays along the wall and floors up it,
 * so a wall always holds a whole number of windows. Its third value numbers the
 * walls, so each one lights different windows, and the fourth is the building's style.
 */
export function buildingTiles(buildings: readonly Building[]): BufferGeometry[] {
  const tiles = new Map<string, Building[]>();
  for (const b of buildings) {
    const [x, z] = b.outer[0]!;
    const key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
    tiles.set(key, [...(tiles.get(key) ?? []), b]);
  }
  return [...tiles.values()].map(tileGeometry);
}

function tileGeometry(buildings: readonly Building[]): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const facade: number[] = [];
  const paint = new Color();
  let wallNumber = 0;

  for (const b of buildings) {
    const style = (hash(`style/${b.id}`) % 1000) / 1000;
    paint.setHex(b.color);
    const wall = paint.toArray() as [number, number, number];
    const roof = paint.multiplyScalar(0.82).toArray() as [number, number, number];
    const floors = storeys(b.height).floors;

    // Outer rings and holes wind in opposite directions, so one formula
    // points every wall away from the solid part.
    for (const ring of [wind(b.outer, true), ...b.holes.map((h) => wind(h, false))]) {
      ring.forEach(([ax, az], i) => {
        const [bx, bz] = ring[(i + 1) % ring.length]!;
        const length = Math.hypot(bx - ax, bz - az);
        if (length < 0.01) return;
        wallNumber++;
        const bays = bayCount(length);
        const corners: [Pt, number, number, number][] = [
          [[ax, az], 0, 0, 0], [[bx, bz], b.height, bays, floors], [[bx, bz], 0, bays, 0],
          [[ax, az], 0, 0, 0], [[ax, az], b.height, 0, floors], [[bx, bz], b.height, bays, floors],
        ];
        for (const [[x, z], y, bay, floor] of corners) {
          position.push(x, y, z);
          normal.push((bz - az) / length, 0, -(bx - ax) / length);
          color.push(...wall);
          facade.push(bays ? bay : PLAIN, bays ? floor : PLAIN, wallNumber, style);
        }
      });
    }
    for (const [x, z] of triangulate(b)) {
      position.push(x, b.height, z);
      normal.push(0, 1, 0);
      color.push(...roof);
      facade.push(PLAIN, PLAIN, 0, style);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  geometry.setAttribute('facade', new Float32BufferAttribute(facade, 4));
  return geometry;
}
