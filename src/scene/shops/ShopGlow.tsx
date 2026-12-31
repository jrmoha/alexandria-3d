import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Color, InstancedMesh, Object3D, PlaneGeometry, ShaderMaterial } from 'three';
import { night } from '../night.ts';
import { SOFT_LIGHT } from '../softLight.ts';
import { type Pool, TONES } from './lit.ts';

/** The ground is lit in the colors of the windows, a little redder in all, as light that comes off walls and wood. */
const [WARM, COOL] = TONES.map(([r, g, b]) => new Color(r / 1.15, g / 1.15, b / 1.22)) as [Color, Color];

const material = new ShaderMaterial({
  uniforms: { uNight: night },
  vertexShader: /* glsl */ `
    varying vec2 vAt;
    varying vec3 vTone;
    void main() {
      vTone = instanceColor;
      vAt = vec2(uv.x * 2.0 - 1.0, 1.0 - uv.y);
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec2 vAt;
    varying vec3 vTone;
    uniform float uNight;
    void main() {
      float side = 1.0 - smoothstep(0.45, 1.0, abs(vAt.x));
      // Bright at the door, then a long faint rest.
      float away = 0.35 * exp(-5.0 * vAt.y) * (1.0 - vAt.y) + 0.8 * (1.0 - smoothstep(0.1, 1.0, vAt.y));
      gl_FragColor = vec4(vTone * side * min(away, 1.0) * uNight * 0.85, 1.0);
    }`,
  ...SOFT_LIGHT,
  transparent: true,
  depthWrite: false,
});

/** Light from shops and kiosks on the ground in front of them, in one draw call. Not drawn by day. */
export function ShopGlow({ pools }: { pools: Pool[] }) {
  const glow = useRef<InstancedMesh>(null);
  const mesh = useMemo(() => {
    // The far edge of the plane is the wall, the near edge is out on the street.
    const all = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), material, pools.length);
    const place = new Object3D();
    const color = new Color();
    pools.forEach(({ at, turn, wide, far, tone }, i) => {
      place.position.set(at[0], 0.21, at[1]);
      place.rotation.y = turn;
      place.scale.set(wide, 1, far);
      place.updateMatrix();
      all.setMatrixAt(i, place.matrix);
      all.setColorAt(i, color.lerpColors(WARM, COOL, tone));
    });
    all.computeBoundingSphere();
    return all;
  }, [pools]);
  useFrame(() => {
    if (glow.current) glow.current.visible = night.value > 0;
  });
  return <primitive ref={glow} object={mesh} />;
}
