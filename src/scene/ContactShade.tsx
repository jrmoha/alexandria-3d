import { useMemo } from 'react';
import { BufferGeometry, Float32BufferAttribute, ShaderMaterial } from 'three';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { wallsOf } from './details.ts';

const OUT = 1.6;
const material = new ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    attribute float dark;
    varying float vDark;
    void main() {
      vDark = dark;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying float vDark;
    void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, vDark * vDark * 0.3); }`,
});

/** Soft shade on the ground where it meets a wall. Baked once, so it costs one draw call. */
export function ContactShade({ area }: { area: Area }) {
  const geometry = useMemo(() => {
    const position: number[] = [];
    const dark: number[] = [];
    for (const building of area.buildings) {
      for (const { a, dir, normal, length } of wallsOf(building, [])) {
        const at = (along: number, out: number): Pt => [
          a[0] + dir[0] * along + normal[0] * out, a[1] + dir[1] * along + normal[1] * out,
        ];
        const [p, q, r, s] = [at(0, 0), at(length, 0), at(length, OUT), at(0, OUT)];
        const cross = dir[0] * normal[1] - dir[1] * normal[0];
        const quad: [Pt, number][] = [[p, 1], [q, 1], [r, 0], [p, 1], [r, 0], [s, 0]];
        for (const [[x, z], shade] of cross < 0 ? quad : quad.toReversed()) {
          position.push(x, 0.19, z);
          dark.push(shade);
        }
      }
    }
    return new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(position, 3))
      .setAttribute('dark', new Float32BufferAttribute(dark, 1));
  }, [area]);
  return <mesh geometry={geometry} material={material} />;
}
