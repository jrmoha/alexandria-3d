import { BufferGeometry, Float32BufferAttribute, ShapeUtils, Vector2 } from 'three';
import type { Pt } from '../../shared/geometry.ts';

export type Polygon = { outer: Pt[]; holes: Pt[][] };

/** Flat triangles facing up, as x, z pairs in groups of three. */
export function triangulate({ outer, holes }: Polygon): Pt[] {
  const points = [outer, ...holes].flat();
  const vec = (ring: Pt[]) => ring.map(([x, z]) => new Vector2(x, z));
  return ShapeUtils.triangulateShape(vec(outer), holes.map(vec)).flatMap((face) => {
    const [a, b, c] = face.map((i) => points[i]!) as [Pt, Pt, Pt];
    return faceUp(a, b, c);
  });
}

export function faceUp(a: Pt, b: Pt, c: Pt): Pt[] {
  const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
  return up >= 0 ? [a, b, c] : [a, c, b];
}

const JOINT_SIDES = 10;

/** A band along a line, with round joints so corners have no gaps. */
export function ribbon(line: readonly Pt[], width: number): Pt[] {
  const r = width / 2;
  const out: Pt[] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!length) continue;
    const nx = (-(b[1] - a[1]) / length) * r;
    const nz = ((b[0] - a[0]) / length) * r;
    const [p, q, s, t]: Pt[] = [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]];
    out.push(...faceUp(p!, q!, s!), ...faceUp(p!, s!, t!));
  }
  for (const p of line.slice(1, -1)) out.push(...joint(p, width));
  return out;
}

/** The round joint of a band. Wide roads get a rounder one, so curbs fit against it. */
export const joint = (p: Pt, width: number): Pt[] => disc(p, width / 2, width > 3 ? 24 : JOINT_SIDES);

/** A flat round shape. */
export function disc([x, z]: Pt, r: number, sides = JOINT_SIDES): Pt[] {
  const at = (k: number): Pt => {
    const angle = (k / sides) * Math.PI * 2;
    return [x + Math.cos(angle) * r, z + Math.sin(angle) * r];
  };
  return Array.from({ length: sides }, (_, k) => faceUp([x, z], at(k), at(k + 1))).flat();
}

export function flatGeometry(triangles: readonly Pt[]): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(triangles.flatMap(([x, z]) => [x, 0, z]), 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(triangles.flatMap(() => [0, 1, 0]), 3));
  return geometry;
}
