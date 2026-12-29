import { TALLEST } from './roofs.ts';

/** Smooth random patterns for plaster, asphalt and paving. */
export const NOISE = /* glsl */ `
#ifndef FX_NOISE
#define FX_NOISE
float fxHash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float fxNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fxHash(i), fxHash(i + vec2(1, 0)), f.x), mix(fxHash(i + vec2(0, 1)), fxHash(i + vec2(1, 1)), f.x), f.y);
}
float fxCloud(vec2 p) {
  return fxNoise(p) * 0.5 + fxNoise(p * 2.1 + 7.3) * 0.3 + fxNoise(p * 4.3 + 1.7) * 0.2;
}
#endif`;

/**
 * The color of the sky in a direction, with clouds and the glow around the sun or moon. The dome, the light and glass
 * all use it. `behind` is what the clouds pass in front of. Needs NOISE and the uniforms of `sky` in skyLight.ts.
 */
export const SKY = /* glsl */ `
uniform vec3 uHorizon, uZenith, uSunColor, uSunDir;
uniform float uSunUp, uNight, uTime;
vec3 skyToward(vec3 dir, vec3 behind) {
  float up = max(dir.y, 0.0);
  // The haze on buildings has the horizon color, so the two must match at the bottom.
  vec3 color = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.75, up), 0.65)) + behind;
  float toward = max(dot(dir, uSunDir), 0.0);
  float glow = pow(toward, 350.0) * 0.5 + pow(toward, 14.0) * 0.16;
  color += uSunColor * glow * mix(1.0, 0.35, uNight) * uSunUp;

  // Clouds drift on a flat layer, thinner toward the horizon.
  vec2 at = dir.xz / (up + 0.12) * 1.3 + uTime * 0.004;
  float puff = fxCloud(at) * 0.7 + fxCloud(at * 2.7 + 4.0) * 0.3;
  float cover = smoothstep(0.50, 0.74, puff) * smoothstep(0.02, 0.2, up);
  vec3 bright = mix(uHorizon * 0.6 + uSunColor * 0.45, uZenith * 2.0 + 0.012, uNight);
  vec3 shade = mix(uHorizon * 0.85, uZenith * 1.4, uNight);
  return mix(color, mix(bright, shade, smoothstep(0.6, 0.9, puff)), cover * 0.8);
}`;

/**
 * What glass at a spot mirrors in a direction: the sky, or the buildings that stand in front of it.
 * Needs SKY and the uniforms from roofs.ts.
 */
export const MIRROR = /* glsl */ `
uniform sampler2D uRoofs;
uniform vec4 uRoofBox;
vec3 mirrored(vec3 from, vec3 outward, vec3 dir) {
  float level = max(length(dir.xz), 0.05);
  vec2 way = dir.xz / level;
  // Starts clear of its own wall.
  vec2 start = from.xz + outward.xz * 4.0;
  float house = 0.0;
  float away = 3.0;
  for (int i = 0; i < 12; i++) {
    float roof = textureLod(uRoofs, (start + way * away - uRoofBox.xy) / uRoofBox.zw, 0.0).r * ${TALLEST.toFixed(1)};
    house = max(house, smoothstep(-0.4, 0.4, roof - from.y - dir.y / level * away));
    away *= 1.35;
  }
  vec3 sky = skyToward(dir, vec3(0.0));
  return mix(sky, uHorizon * vec3(0.30, 0.25, 0.19), house);
}`;
