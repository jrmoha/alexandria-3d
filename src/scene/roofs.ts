import { ClampToEdgeWrapping, DataTexture, LinearFilter, RedFormat, Vector4 } from 'three';
import { inRing } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';

/** Meters per cell. */
const CELL = 3;
/** The highest roof a cell can hold, in meters. */
export const TALLEST = 102;

export type RoofMap = { data: Uint8Array<ArrayBuffer>; width: number; depth: number; minX: number; minZ: number };

/** How high the buildings are at every spot, as a picture seen from above. The outer cells are always empty. */
export function roofMap({ bounds, buildings }: Pick<Area, 'bounds' | 'buildings'>): RoofMap {
  const minX = bounds.minX - CELL;
  const minZ = bounds.minZ - CELL;
  const width = Math.ceil((bounds.maxX - minX) / CELL) + 1;
  const depth = Math.ceil((bounds.maxZ - minZ) / CELL) + 1;
  const data = new Uint8Array(width * depth);
  for (const { outer, holes, height } of buildings) {
    const value = Math.min(255, Math.round((height / TALLEST) * 255));
    const xs = outer.map(([x]) => (x - minX) / CELL);
    const zs = outer.map(([, z]) => (z - minZ) / CELL);
    for (let j = Math.max(1, Math.floor(Math.min(...zs))); j <= Math.min(depth - 2, Math.max(...zs)); j++) {
      for (let i = Math.max(1, Math.floor(Math.min(...xs))); i <= Math.min(width - 2, Math.max(...xs)); i++) {
        const middle: [number, number] = [minX + (i + 0.5) * CELL, minZ + (j + 0.5) * CELL];
        if (inRing(middle, outer) && !holes.some((hole) => inRing(middle, hole))) data[j * width + i] = Math.max(data[j * width + i]!, value);
      }
    }
  }
  return { data, width, depth, minX, minZ };
}

/** Shader uniforms: the picture, and its corner and size in meters. */
export const roofs = {
  uRoofs: { value: new DataTexture(new Uint8Array(1), 1, 1, RedFormat) },
  uRoofBox: { value: new Vector4(0, 0, 1, 1) },
};
roofs.uRoofs.value.needsUpdate = true;

/** Tells every pane of glass which buildings stand around it. */
export function showRoofs(area: Area): void {
  const { data, width, depth, minX, minZ } = roofMap(area);
  const texture = new DataTexture(data, width, depth, RedFormat);
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  // Rows of one byte per cell, so any width is fine.
  texture.unpackAlignment = 1;
  texture.needsUpdate = true;
  roofs.uRoofs.value.dispose();
  roofs.uRoofs.value = texture;
  roofs.uRoofBox.value.set(minX, minZ, width * CELL, depth * CELL);
}
