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
