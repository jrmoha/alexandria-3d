import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { BackSide, type Mesh, ShaderMaterial, SphereGeometry } from 'three';
import { NOISE } from './glsl.ts';
import { address } from '../state/address.ts';
import { night } from './night.ts';
import { seconds, skyLight } from './skyLight.ts';

const dome = new SphereGeometry(1000, 32, 16);
const material = new ShaderMaterial({
  uniforms: { ...skyLight, uNight: night, uTime: seconds },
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
    uniform vec3 uHorizon, uZenith, uSunColor, uSunDir;
    uniform float uSunUp, uNight, uTime;
    ${NOISE}
    void main() {
      vec3 dir = normalize(vDir);
      float up = max(dir.y, 0.0);
      // The haze on buildings has the horizon color, so the two must match at the bottom.
      vec3 color = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.75, up), 0.65));

      // Stars, one at most per small patch of sky.
      vec3 grid = dir * 90.0;
      vec3 cell = floor(grid);
      float dice = fxHash(cell.xy + cell.z * 17.3);
      float star = step(0.985, dice) * (1.0 - smoothstep(0.05, 0.3, length(fract(grid) - 0.5)));
      color += star * (0.4 + 0.6 * fract(dice * 977.0)) * uNight * smoothstep(0.05, 0.3, up);

      // Sun or moon, with a wide soft glow.
      float toward = max(dot(dir, uSunDir), 0.0);
      float disc = mix(smoothstep(0.9994, 0.9997, toward), smoothstep(0.99965, 0.9998, toward), uNight);
      float glow = pow(toward, 350.0) * 0.5 + pow(toward, 14.0) * 0.16;
      color += uSunColor * (disc * 1.2 + glow * mix(1.0, 0.35, uNight)) * uSunUp;

      // Clouds drift on a flat layer, thinner toward the horizon.
      vec2 at = dir.xz / (up + 0.12) * 1.3 + uTime * 0.004;
      float puff = fxCloud(at) * 0.7 + fxCloud(at * 2.7 + 4.0) * 0.3;
      float cover = smoothstep(0.50, 0.74, puff) * smoothstep(0.02, 0.2, up);
      vec3 bright = mix(uHorizon * 0.6 + uSunColor * 0.45, uZenith * 2.0 + 0.012, uNight);
      vec3 shade = mix(uHorizon * 0.85, uZenith * 1.4, uNight);
      color = mix(color, mix(bright, shade, smoothstep(0.6, 0.9, puff)), cover * 0.8);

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
