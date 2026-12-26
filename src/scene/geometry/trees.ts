import {
  type BufferGeometry, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash } from '../../shared/hash.ts';
import { inRing, type Pt } from '../../shared/geometry.ts';
import type { Area } from '../../shared/schema.ts';

export const ROUND = 0;
export const PALM = 1;

/** Mostly palms, as in the photos of the square and the Corniche. Some garden trees are round. */
export const treeKind = (at: Pt, greens: Area['greens']) =>
  greens.some((g) => inRing(at, g.outer)) && hash(at.join()) % 5 === 0 ? ROUND : PALM;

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
  // Four rings of fan leaves, from upright to hanging.
  const fronds = [[0.3, 1.5], [0.85, 1.8], [1.4, 1.9], [2.05, 1.6]].flatMap(([lean = 0, reach = 0], ring) =>
    Array.from({ length: 10 }, (_, i) =>
      new ConeGeometry(0.3, reach, 3)
        .rotateX(Math.PI)
        .scale(1, 1, 0.16)
        .translate(0, reach / 2 + 0.1, 0)
        .rotateX(lean)
        .rotateY(((i + ring * 0.37) / 10) * Math.PI * 2)
        .translate(0, 7.3, 0)));
  return mergeGeometries([
    part(new CylinderGeometry(0.14, 0.2, 2.4, 6).translate(0, 1.2, 0), '#7a5b3c', ROUND),
    part(blob(1.5, 0, 3.3, 0), '#4f8a45', ROUND),
    part(blob(1.05, 0.8, 4, 0.3), '#5c9a4e', ROUND),
    part(blob(0.95, -0.7, 3.8, -0.4), '#457c3e', ROUND),
    part(new CylinderGeometry(0.15, 0.27, 7.2, 8).translate(0, 3.6, 0), '#85715a', PALM),
    part(new CylinderGeometry(0.42, 0.2, 1.1, 8).translate(0, 6.75, 0), '#93805c', PALM),
    ...fronds.map((f, i) => part(f, ['#7fa653', '#6d9a4c', '#5a8544', '#7d8a4c'][Math.floor(i / 10)]!, PALM)),
  ]);
}
