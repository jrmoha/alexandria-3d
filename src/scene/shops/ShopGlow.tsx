import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { AdditiveBlending, InstancedMesh, Object3D, PlaneGeometry, ShaderMaterial } from 'three';
import { night } from '../night.ts';
import { isLit } from './lit.ts';
import type { Shop } from './plan.ts';

const REACH = 4.4;
/** How far the light spreads past each side of the window. */
const SPREAD = 0.9;

const material = new ShaderMaterial({
  uniforms: { uNight: night },
  vertexShader: /* glsl */ `
    varying vec2 vAt;
    void main() {
      vAt = vec2(uv.x * 2.0 - 1.0, 1.0 - uv.y);
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vAt;
    uniform float uNight;
    void main() {
      float side = 1.0 - smoothstep(0.45, 1.0, abs(vAt.x));
      float away = 1.0 - smoothstep(0.0, 1.0, vAt.y);
      gl_FragColor = vec4(vec3(1.0, 0.80, 0.54) * side * away * uNight * 0.55, 1.0);
    }`,
  blending: AdditiveBlending,
  transparent: true,
  depthWrite: false,
});

/** Light from the shop windows on the ground in front of them, in one draw call. Not drawn by day. */
export function ShopGlow({ shops }: { shops: Shop[] }) {
  const glow = useRef<InstancedMesh>(null);
  const mesh = useMemo(() => {
    const lit = shops.filter(isLit);
    // The far edge of the plane is the wall, the near edge is out on the street.
    const all = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), material, lit.length);
    const place = new Object3D();
    lit.forEach(({ at, size, turn }, i) => {
      place.position.set(at[0], 0.21, at[2]);
      place.rotation.y = turn;
      place.scale.set(size[0] + SPREAD * 2, 1, REACH);
      place.updateMatrix();
      all.setMatrixAt(i, place.matrix);
    });
    all.computeBoundingSphere();
    return all;
  }, [shops]);
  useFrame(() => {
    if (glow.current) glow.current.visible = night.value > 0;
  });
  return <primitive ref={glow} object={mesh} />;
}
