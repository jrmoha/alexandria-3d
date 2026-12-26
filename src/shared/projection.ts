import type { Pt } from './geometry.ts';

export const BOX = { south: 31.198, west: 29.897, north: 31.2025, east: 29.9025 };
const ORIGIN = { lat: 31.2003, lon: 29.8998 };
const M_PER_DEG = 111_320;
const M_PER_DEG_LON = M_PER_DEG * Math.cos((ORIGIN.lat * Math.PI) / 180);

/** [lon, lat] to meters from the origin: x east, z south. */
export const project = ([lon = 0, lat = 0]: readonly number[]): Pt => [
  (lon - ORIGIN.lon) * M_PER_DEG_LON,
  (ORIGIN.lat - lat) * M_PER_DEG,
];

/** Back from meters to [lon, lat]. */
export const unproject = ([x, z]: Pt): [lon: number, lat: number] => [ORIGIN.lon + x / M_PER_DEG_LON, ORIGIN.lat - z / M_PER_DEG];

const [minX, maxZ] = project([BOX.west, BOX.south]);
const [maxX, minZ] = project([BOX.east, BOX.north]);
export const BOUNDS = { minX, maxX, minZ, maxZ };
export type Bounds = typeof BOUNDS;
