import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Shape, ShapeGeometry } from 'three';
import { painted } from './painted.ts';

/** A block from its middle across, its lower and upper height, and its back and front. */
export const block = (x: number, wide: number, low: number, high: number, back: number, front: number, hex: string) =>
  painted(new BoxGeometry(wide, high - low, front - back).translate(x, (low + high) / 2, (back + front) / 2), hex);
export const pillar = (x: number, z: number, low: number, high: number, r: number, hex: string, foot: string) => [
  painted(new CylinderGeometry(r * 0.88, r, high - low - 0.8, 12).translate(x, (low + high) / 2, z), hex),
  painted(new CylinderGeometry(r * 1.5, r * 0.88, 0.4, 10).translate(x, high - 0.2, z), foot),
  painted(new CylinderGeometry(r * 1.15, r * 1.35, 0.4, 10).translate(x, low + 0.2, z), foot),
];

/** A round-topped outline standing on `low`. */
export function arch(half: number, low: number, spring: number, top: number): Shape {
  const shape = new Shape();
  shape.moveTo(-half, low);
  shape.lineTo(-half, spring);
  shape.absellipse(0, spring, half, top - spring, Math.PI, 0, true);
  shape.lineTo(half, low);
  return shape;
}
/** The rim between two round-topped outlines, open at the bottom. */
export function rim(half: number, low: number, spring: number, top: number, thick: number): Shape {
  const shape = arch(half, low, spring, top);
  shape.lineTo(half - thick, low);
  shape.lineTo(half - thick, spring);
  shape.absellipse(0, spring, half - thick, top - spring - thick, 0, Math.PI, false);
  shape.lineTo(-half + thick, low);
  return shape;
}
export const deep = (shape: Shape, back: number, front: number, hex: string, x = 0, curveSegments = 20) =>
  painted(new ExtrudeGeometry(shape, { depth: front - back, bevelEnabled: false, curveSegments }).translate(x, 0, back), hex);
export const flat = (shape: Shape, z: number, hex: string, x = 0) => painted(new ShapeGeometry(shape, 14).translate(x, 0, z), hex);
