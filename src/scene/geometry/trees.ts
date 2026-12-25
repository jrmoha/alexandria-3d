import {
  type BufferGeometry, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { inRing, type Pt } from '../../shared/geometry.ts';
import type { Area } from '../../shared/schema.ts';

export const ROUND = 0;
export const PALM = 1;

/** A palm where the tree isn't in a garden, which means along the Corniche. */
export const treeKind = (at: Pt, greens: Area['greens']) =>
  greens.some((g) => inRing(at, g.outer)) ? ROUND : PALM;

function part(source: BufferGeometry, hex: string, kind: number): BufferGeometry {
  const geometry = source.index ? source.toNonIndexed() : source;
  geometry.deleteAttribute('uv');
  geometry.computeVertexNormals();
  const { count } = geometry.getAttribute('position');
  const color = new Color(hex).toArray();
  geometry.setAttribute('color', new Float32BufferAttribute(Array.from({ length: count }, () => color).flat(), 3));
  geometry.setAttribute('kind', new Float32BufferAttribute(new Array<number>(count).fill(kind), 1));
  return geometry;
}

/** Both tree shapes in one geometry. The shader keeps the one each instance asks for. */
export function treeGeometry(): BufferGeometry {
  const blob = (r: number, x: number, y: number, z: number) => new IcosahedronGeometry(r, 1).translate(x, y, z);
  const fronds = Array.from({ length: 9 }, (_, i) =>
    new ConeGeometry(0.32, 2.7, 4)
      .scale(1, 1, 0.25)
      .translate(0, 1.35, 0)
      .rotateX(i % 2 ? 1.95 : 1.45)
      .rotateY((i / 9) * Math.PI * 2)
      .translate(0, 7.1, 0),
  );
  return mergeGeometries([
    part(new CylinderGeometry(0.14, 0.2, 2.4, 6).translate(0, 1.2, 0), '#7a5b3c', ROUND),
    part(blob(1.5, 0, 3.3, 0), '#4f8a45', ROUND),
    part(blob(1.05, 0.8, 4, 0.3), '#5c9a4e', ROUND),
    part(blob(0.95, -0.7, 3.8, -0.4), '#457c3e', ROUND),
    part(new CylinderGeometry(0.14, 0.24, 7.1, 7).translate(0, 3.55, 0), '#8f7350', PALM),
    ...fronds.map((f, i) => part(f, i % 2 ? '#4c8748' : '#5f9c52', PALM)),
  ]);
}
