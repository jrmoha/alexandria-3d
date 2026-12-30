import { BoxGeometry, type BufferGeometry, CylinderGeometry, MeshLambertMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Pt } from '../shared/geometry.ts';
import { painted } from './geometry/painted.ts';

/**
 * Qaitbay fort, almost 2 km away across the bay. The place is from Wikipedia's coordinates
 * (31.213 N, 29.8852 E). The shape is from the photo listed in docs/reference/buildings.md, and
 * the sizes are estimates.
 */
export const FORT: Pt = [-1390, -1414];
const [WALL, SHADE, DARK, ROCK] = ['#d3c5a6', '#c2b392', '#8f8470', '#b3a88f'];

const box = (x: number, z: number, wide: number, low: number, high: number, deep: number, hex: string) =>
  painted(new BoxGeometry(wide, high - low, deep).translate(x, (low + high) / 2, z), hex);
const round = (x: number, z: number, r: number, low: number, high: number, hex: string) =>
  painted(new CylinderGeometry(r, r, high - low, 12).translate(x, (low + high) / 2, z), hex);
/** Teeth along the top of a square block. */
const teeth = (half: number, top: number, count: number, size: number) => Array.from({ length: count }, (_, i) => -half + (i * half * 2) / (count - 1))
  .flatMap((d) => [box(d, half, size, top, top + size, 1, WALL), box(d, -half, size, top, top + size, 1, WALL), box(half, d, 1, top, top + size, size, WALL), box(-half, d, 1, top, top + size, size, WALL)]);

const geometry: BufferGeometry = mergeGeometries([
  // The rocks, and the long breakwater that closes the harbor.
  box(0, 0, 150, -1, 2.5, 110, ROCK), box(270, 30, 420, -1, 2.2, 9, ROCK),
  // The outer wall with its round corners, and the square keep.
  box(0, 0, 120, 2, 9, 84, SHADE), ...[-60, 60].flatMap((x) => [-42, 42].map((z) => round(x, z, 7, 2, 10.5, SHADE))),
  box(0, -8, 32, 2, 24, 32, WALL), ...[-16, 16].flatMap((x) => [-24, 8].map((z) => round(x, z, 4, 2, 27, WALL))),
  ...teeth(16, 24, 9, 1.6).map((g) => g.translate(0, 0, -8)),
  // The tall arch of the gate and two rows of small windows, toward the city.
  box(0, 8.2, 5, 9, 17, 1, DARK), ...[-11, -7, 7, 11].flatMap((x) => [13, 18.5].map((y) => box(x, 8.2, 1.4, y, y + 2.2, 1, DARK))),
  painted(new CylinderGeometry(0.15, 0.15, 12, 5).translate(0, 30, -8), DARK),
]).rotateY(Math.PI / 4);
// The haze would hide it completely, so the colors are already pale.
// Always far away, so the cheap material does.
const material = new MeshLambertMaterial({ vertexColors: true, fog: false });

export const Fort = () => <mesh name="qaitbay" geometry={geometry} material={material} position={[FORT[0], 0, FORT[1]]} />;
