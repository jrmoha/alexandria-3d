import { BoxGeometry, type BufferGeometry, Color, Float32BufferAttribute } from 'three';

/** One flat color for a whole piece, without an index, so all kinds of pieces merge into one shape. */
export function painted(shape: BufferGeometry, hex: string): BufferGeometry {
  const geometry = shape.index ? shape.toNonIndexed() : shape;
  const { count } = geometry.getAttribute('position');
  const color = new Color(hex).toArray();
  return geometry.setAttribute('color', new Float32BufferAttribute(Array.from({ length: count }, () => color).flat(), 3));
}

/** A box from its size and middle. */
export const paintedBox = (w: number, h: number, l: number, x: number, y: number, z: number, hex: string, tilt = 0) =>
  painted(new BoxGeometry(w, h, l).rotateX(tilt).translate(x, y, z), hex);
