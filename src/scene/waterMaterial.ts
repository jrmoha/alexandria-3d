import { MeshLambertMaterial } from 'three';
import { COLORS } from './colors.ts';
import { NOISE } from './glsl.ts';
import { seconds, skyLight } from './skyLight.ts';

/** Water that mirrors the sky at low angles and glitters under the sun. With `waves`, it also moves up and down. */
export function waterMaterial(waves: boolean): MeshLambertMaterial {
  // It works out its own mirror image and glitter below, so the cheap material does.
  const material = new MeshLambertMaterial({ color: COLORS.sea });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, skyLight, { uTime: seconds });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${waves ? 'attribute float calm;' : ''}\nuniform float uTime;\nvarying float vCrest;\nvarying vec3 vWater;`)
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
vCrest = 0.0;
${waves ? /* glsl */ `// Never below zero, so the water can't sink under the land.
float wave = 1.0
  + 0.5 * sin(position.x * 0.21 + position.z * 0.13 + uTime * 0.9)
  + 0.3 * sin(position.z * 0.34 - position.x * 0.11 + uTime * 1.3)
  + 0.2 * sin(position.x * 0.47 - position.z * 0.29 - uTime * 1.7);
transformed.y += 0.28 * calm * wave;
vCrest = calm * (wave - 1.0);` : ''}
vWater = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
varying float vCrest;
varying vec3 vWater;
uniform float uTime, uSunUp, uStars;
uniform vec3 uHorizon, uZenith, uSunColor, uSunDir, uPath;
${NOISE}
float ripple(vec2 p) {
  return fxNoise(p * 0.55 + uTime * vec2(0.35, 0.2)) + 0.5 * fxNoise(p * 1.7 - uTime * vec2(0.5, -0.4)) + 0.2 * fxNoise(p * 4.3 + uTime * 0.9);
}`,
      )
      .replace(
        '#include <opaque_fragment>',
        /* glsl */ `{
  vec3 toEye = cameraPosition - vWater;
  float far = length(toEye);
  toEye /= far;
  // Ripples flatten with distance, where they would only shimmer.
  float rough = 0.55 / (1.0 + far * 0.018);
  float here = ripple(vWater.xz);
  vec2 slope = vec2(ripple(vWater.xz + vec2(0.25, 0.0)) - here, ripple(vWater.xz + vec2(0.0, 0.25)) - here) * 4.0;
  vec3 n = normalize(vec3(-slope.x * rough, 1.0, -slope.y * rough));
  vec3 mirror = reflect(-toEye, n);
  mirror.y = abs(mirror.y);
  float edge = 0.03 + 0.72 * pow(1.0 - max(dot(n, toEye), 0.0), 4.0);
  vec3 sky = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.75, mirror.y), 0.65));
  // Deep water sends hardly any of the city's light back, so under a dark sky it is nearly black.
  outgoingLight *= (0.62 + 0.22 * vCrest + 0.12 * here) * mix(1.0, 0.35, uStars);
  outgoingLight = mix(outgoingLight, sky, edge);
  float shine = max(dot(mirror, uSunDir), 0.0);
  // The low sun lays a path of glitter on the water, from the horizon to your feet. It widens where waves close by are steeper.
  float under = max(dot(-toEye.xz, uPath.xy), 0.0) / max(length(toEye.xz), 0.001);
  float glitter = smoothstep(0.55, 1.15, ripple(vWater.xz * vec2(0.6, 1.5) + 7.0));
  outgoingLight += vec3(1.0, 0.42, 0.12) * uPath.z * pow(under, mix(60.0, 260.0, smoothstep(0.0, 160.0, far))) * (0.25 + 1.5 * glitter);
  outgoingLight += uSunColor * (pow(shine, 260.0) * 2.2 + pow(shine, 24.0) * 0.12) * uSunUp;
}
#include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => `water-${waves}`;
  return material;
}
