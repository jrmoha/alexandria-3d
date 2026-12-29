/** Smooth random patterns for plaster, asphalt and paving. */
export const NOISE = /* glsl */ `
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
}`;

/**
 * What glass at a spot mirrors in a direction: the sky of SkyDome.tsx, and in front of it plain houses across the street.
 * Needs NOISE, and the uHorizon and uZenith uniforms from skyLight.ts.
 */
export const MIRROR = /* glsl */ `
uniform vec3 uHorizon;
uniform vec3 uZenith;
vec3 mirrored(vec3 from, vec3 dir) {
  vec3 sky = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.75, max(dir.y, 0.0)), 0.65));
  // Where the reflected line of sight meets the houses, about 16 m away.
  float level = max(length(dir.xz), 0.05);
  vec2 there = from.xz + dir.xz / level * 16.0;
  float roof = 9.0 + 9.0 * fxHash(floor(there / 13.0));
  float house = 1.0 - smoothstep(roof - 0.4, roof + 0.4, from.y + dir.y / level * 16.0);
  return mix(sky, uHorizon * vec3(0.30, 0.25, 0.19), house);
}`;
