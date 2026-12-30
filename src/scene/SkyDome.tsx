import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { BackSide, type Mesh, ShaderMaterial, SphereGeometry } from 'three';
import { NOISE, SKY } from './glsl.ts';
import { address } from '../state/address.ts';
import { seconds, sky } from './skyLight.ts';

const dome = new SphereGeometry(1000, 32, 16);
const material = new ShaderMaterial({
  uniforms: sky,
  side: BackSide,
  depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec3 vDir;
    void main() {
      vDir = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vDir;
    uniform float uStars;
    ${NOISE}
    ${SKY}
    void main() {
      vec3 dir = normalize(vDir);

      // Stars, one at most per small patch of sky.
      vec3 grid = dir * 90.0;
      vec3 cell = floor(grid);
      float dice = fxHash(cell.xy + cell.z * 17.3);
      float star = step(0.985, dice) * (1.0 - smoothstep(0.05, 0.3, length(fract(grid) - 0.5)));
      vec3 behind = vec3(star * (0.4 + 0.6 * fract(dice * 977.0)) * uStars * smoothstep(0.05, 0.3, max(dir.y, 0.0)));

      // Sun or moon.
      float toward = max(dot(dir, uSunDir), 0.0);
      float disc = mix(smoothstep(0.9994, 0.9997, toward), smoothstep(0.99965, 0.9998, toward), uNight);
      behind += uSunColor * disc * 1.2 * uSunUp;

      vec3 color = skyToward(dir, behind);
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }`,
});

/** Sky, sun or moon, clouds and stars in one draw call. It follows the camera, so you never get closer to it. */
export function SkyDome() {
  const mesh = useRef<Mesh>(null);
  useFrame(({ camera }, delta) => {
    if (!address.still) seconds.value += Math.min(delta, 0.1);
    mesh.current?.position.copy(camera.position);
  });
  return <mesh ref={mesh} geometry={dome} material={material} frustumCulled={false} renderOrder={-1} />;
}
