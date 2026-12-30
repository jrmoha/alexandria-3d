import {
  BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry, Vector3,
  CircleGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash } from '../../shared/hash.ts';
import { inRing, insideAny, type Pt } from '../../shared/geometry.ts';
import type { Area } from '../../shared/schema.ts';
import { GROUNDS } from '../groundsPlace.ts';

export const ROUND = 0;
export const PALM = 1;

const inYard = insideAny([...GROUNDS.values()].filter((g) => g.kind === 'yard').map((g) => g.outer));

/** Mostly palms, as in the photos of the square and the Corniche. Some garden trees are round. */
export const treeKind = (at: Pt, greens: Area['greens']) => {
  const dice = hash(at.join()) % 5;
  // A yard mostly has round trees, for the shade.
  if (inYard(at)) return dice === 0 ? PALM : ROUND;
  return dice === 0 && greens.some((g) => inRing(at, g.outer)) ? ROUND : PALM;
};

const roll = (key: string) => (hash(key) % 1000) / 1000;

/** Triangles with one color and one normal per corner. */
type Mesh = { position: number[]; normal: number[]; color: number[] };
const empty = (): Mesh => ({ position: [], normal: [], color: [] });
function triangle(mesh: Mesh, corners: [Vector3, Vector3, Vector3], normal: Vector3, color: Color) {
  for (const p of corners) {
    mesh.position.push(p.x, p.y, p.z);
    mesh.normal.push(normal.x, normal.y, normal.z);
    mesh.color.push(color.r, color.g, color.b);
  }
}
function finish({ position, normal, color }: Mesh, kind: number): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(color, 3));
  geometry.setAttribute('kind', new Float32BufferAttribute(new Array<number>(position.length / 3).fill(kind), 1));
  return geometry;
}
function solid(source: BufferGeometry, hex: string, kind: number): BufferGeometry {
  const flat = source.index ? source.toNonIndexed() : source;
  const { count } = flat.getAttribute('position');
  const color = new Color(hex).toArray();
  return finish({
    position: [...flat.getAttribute('position').array], normal: [...flat.getAttribute('normal').array],
    color: Array.from({ length: count }, () => color).flat(),
  }, kind);
}

const TOP = 7.4;
/** Below this height people see the pieces of a trunk from above. */
const LIDS_TO = 1.7;
const LEAFLETS = 9;

/** One palm leaf: a bent rib with narrow leaflets on both sides. It starts up at `rise` and hangs by its own weight. */
function frond(mesh: Mesh, turn: number, rise: number, length: number, color: Color) {
  const out = new Vector3(Math.sin(turn), 0, Math.cos(turn));
  const side = new Vector3(out.z, 0, -out.x);
  const at = (t: number) => out.clone().multiplyScalar(Math.cos(rise) * length * t * (1 - 0.18 * t))
    .add(new Vector3(0, TOP + Math.sin(rise) * length * t - 1.05 * t * t * (length / 2.4), 0));
  const paint = new Color();
  for (let i = 0; i < LEAFLETS; i++) {
    const t = 0.14 + (0.86 * i) / LEAFLETS;
    const [a, b, tip] = [at(t), at(t + 0.12), at(Math.min(1.12, t + 0.2))];
    const wide = 0.62 * Math.sin(Math.PI * (0.16 + 0.76 * t)) + 0.05;
    for (const s of [-1, 1]) {
      const end = tip.clone().addScaledVector(side, s * wide).add(new Vector3(0, -0.2 - wide * 0.42, 0));
      const normal = new Vector3(0, 1, 0).addScaledVector(side, s * 0.45).addScaledVector(out, 0.35).normalize();
      paint.copy(color).multiplyScalar(0.82 + 0.32 * roll(`leaflet/${turn.toFixed(2)}/${i}/${s}`));
      triangle(mesh, [a, b, end], normal, paint);
    }
  }
  // The rib itself.
  const thick = side.clone().multiplyScalar(0.035);
  paint.set('#6d7a42');
  for (let i = 0; i < 4; i++) {
    const [a, b] = [at(i / 4), at((i + 1) / 4)];
    triangle(mesh, [a.clone().add(thick), a.clone().sub(thick), b], new Vector3(0, 1, 0), paint);
  }
}

function palm(): BufferGeometry[] {
  const leaves = empty();
  // Rings of leaves, from the young upright ones to the old hanging ones.
  const rings: [count: number, rise: number, length: number, color: string][] = [
    [7, 1.2, 2, '#5f8a3e'], [11, 0.8, 2.4, '#4f7d38'], [13, 0.38, 2.5, '#436f33'], [13, -0.1, 2.3, '#3b632f'], [9, -0.7, 1.7, '#7d7443'],
  ];
  for (const [ring, [count, rise, length, color]] of rings.entries()) {
    for (let i = 0; i < count; i++) {
      const key = `frond/${ring}/${i}`;
      frond(leaves, ((i + ring * 0.37 + roll(key) * 0.4) / count) * Math.PI * 2, rise + (roll(`${key}/r`) - 0.5) * 0.3,
        length * (0.88 + 0.24 * roll(`${key}/l`)), new Color(color));
    }
  }
  // A trunk of short stacked pieces, each a little wider at its top, like cut leaf stems.
  const pieces = 34;
  const thickAt = (i: number) => 0.27 - 0.1 * (i / pieces) + 0.09 * Math.max(0, 1 - i / 5);
  const trunk = Array.from({ length: pieces }, (_, i) => {
    const thick = thickAt(i);
    return solid(new CylinderGeometry(thick + 0.012, thick - 0.006, TOP / pieces, 9, 1, true).translate(0, ((i + 0.5) * TOP) / pieces, 0),
      i % 2 ? '#75624e' : '#806c56', PALM);
  });
  // Each piece is wider than the foot of the next one. Up to eye height you look down into that gap, so a lid closes it.
  const lids = trunk.slice(0, Math.ceil((LIDS_TO * pieces) / TOP)).map((_, i) =>
    solid(new CircleGeometry(thickAt(i) + 0.012, 9, -Math.PI / 2).rotateX(-Math.PI / 2).translate(0, ((i + 1) * TOP) / pieces, 0), i % 2 ? '#75624e' : '#806c56', PALM));
  return [...trunk, ...lids, solid(new IcosahedronGeometry(0.42, 1).scale(0.9, 1.15, 0.9).translate(0, TOP - 0.15, 0), '#857047', PALM), finish(leaves, PALM)];
}

/** A broad garden tree: dark inside, with a shell of many small leaf clusters. */
function broad(): BufferGeometry[] {
  const blobs: [x: number, y: number, z: number, r: number][] = [
    [0, 3.7, 0, 1.45], [1.15, 3.5, 0.4, 1.1], [-1.05, 3.6, -0.5, 1.15], [0.2, 3.35, -1.15, 1.05], [-0.35, 3.4, 1.15, 1.05], [0.15, 4.75, 0.1, 1.05],
  ];
  const leaves = empty();
  const paint = new Color();
  for (const [b, [x, y, z, r]] of blobs.entries()) {
    const count = Math.round(150 * r);
    for (let i = 0; i < count; i++) {
      // Evenly spread over the ball.
      const up = 1 - (2 * (i + 0.5)) / count;
      const round = Math.sqrt(1 - up * up);
      const normal = new Vector3(Math.cos(i * 2.39996) * round, up, Math.sin(i * 2.39996) * round);
      const key = `leaf/${b}/${i}`;
      const middle = normal.clone().multiplyScalar(r * (0.86 + 0.26 * roll(key))).add(new Vector3(x, y, z));
      const across = new Vector3(0, 1, 0).cross(normal).normalize().applyAxisAngle(normal, roll(`${key}/t`) * 6.28);
      const along = normal.clone().cross(across);
      const size = 0.17 + 0.12 * roll(`${key}/s`);
      const tilt = (roll(`${key}/u`) - 0.5) * 0.9 * size;
      const corner = (u: number, v: number) => middle.clone().addScaledVector(across, u * size).addScaledVector(along, v * size).addScaledVector(normal, u * v * tilt);
      const light = normal.clone().add(new Vector3(0, 0.5, 0)).normalize();
      paint.set(['#4f8240', '#5d9348', '#456f38', '#6a9c50'][hash(key) % 4]!).multiplyScalar(0.72 + 0.32 * (0.5 + 0.5 * up));
      const [p, q, s, t] = [corner(-1, -0.6), corner(0.7, -1), corner(1, 0.6), corner(-0.6, 1)];
      triangle(leaves, [p, q, s], light, paint);
      triangle(leaves, [p, s, t], light, paint);
    }
  }
  const branch = (x: number, z: number) => new CylinderGeometry(0.06, 0.12, 1.7, 6).translate(0, 0.85, 0)
    .rotateZ(-x * 0.55).rotateX(z * 0.55).translate(0, 1.9, 0);
  return [
    solid(new CylinderGeometry(0.15, 0.25, 2.3, 9).translate(0, 1.15, 0), '#6d5843', ROUND),
    ...[[1, 0.3], [-0.9, -0.5], [0.1, 1], [0.2, -1]].map(([x = 0, z = 0]) => solid(branch(x, z), '#64503c', ROUND)),
    ...blobs.map(([x, y, z, r]) => solid(new IcosahedronGeometry(r * 0.84, 1).translate(x, y, z), '#2f4f2a', ROUND)),
    finish(leaves, ROUND),
  ];
}

/** Both tree shapes in one geometry. The shader keeps the one each instance asks for. */
export function treeGeometry(): BufferGeometry {
  return mergeGeometries([...broad(), ...palm()]);
}
