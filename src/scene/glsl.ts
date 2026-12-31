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
  vec3 color = mix(uHorizon, uZenith, pow(smoothstep(0.0, 0.75, up), 0.65));
  float toward = max(dot(dir, uSunDir), 0.0);
  float glow = pow(toward, 350.0) * 0.5 + pow(toward, 14.0) * 0.16;
  color += uSunColor * glow * mix(1.0, 0.35, uNight) * uSunUp;

  // Clouds drift on a flat layer, thinner toward the horizon.
  vec2 at = dir.xz / (up + 0.12) * 1.3 + uTime * 0.004;
  float puff = fxCloud(at) * 0.7 + fxCloud(at * 2.7 + 4.0) * 0.3;
  float cover = smoothstep(0.50, 0.74, puff) * smoothstep(0.02, 0.2, up);
  vec3 bright = mix(uHorizon * 0.6 + uSunColor * 0.45, uZenith * 2.0 + 0.012, uNight);
  vec3 shade = mix(uHorizon * 0.85, uZenith * 1.4, uNight);
  // At night no star shines through a cloud.
  color += behind * (1.0 - cover * uNight);
  return mix(color, mix(bright, shade, smoothstep(0.6, 0.9, puff)), cover * 0.8);
}`;

/**
 * How bright a lit room looks through its window, at `at` from its lower left corner (0, 0) to its upper right one (1, 1).
 * Some have drawn curtains, some have them pushed aside, and some have none, with a lamp somewhere behind the glass.
 */
/**
 * Old paint on a shop front: pale where the sun gets at it, threads of dirt under everything that drips, dust near the
 * street and small chips. `at` is meters along and up the front, `up` meters above the street. Needs NOISE.
 */
export const WORN_PAINT = /* glsl */ `
vec3 wornPaint(vec3 paint, vec2 at, float up) {
  float fine = 1.0 - smoothstep(0.02, 0.09, max(fwidth(at.x), fwidth(at.y)));
  float grey = dot(paint, vec3(0.2126, 0.7152, 0.0722));
  float faded = smoothstep(0.38, 0.72, fxCloud(at * vec2(0.8, 0.6) + 3.0));
  paint = mix(paint, mix(paint, vec3(grey), 0.4) * 1.2 + 0.018, 0.6 * faded);
  float thread = smoothstep(0.42, 0.95, fxNoise(vec2(at.x * 9.0, at.y * 0.7))) * smoothstep(0.35, 0.7, fxNoise(vec2(at.x * 1.3, at.y * 0.3 + 9.0)));
  paint *= 1.0 - 0.42 * thread;
  float splash = 1.0 - smoothstep(0.0, 0.95, up - 0.15 + 0.5 * fxNoise(vec2(at.x * 3.0, 2.0)));
  paint = mix(paint, vec3(0.27, 0.235, 0.18), 0.34 * splash);
  // Bags, feet and doors knock the paint off, so there is little of it higher up.
  // Turned and bent, because the noise nearly repeats itself every three steps, which shows as an even row along the ground.
  vec2 bent = mat2(0.8, 0.6, -0.6, 0.8) * (at * vec2(27.0, 19.0)) + 5.0 * vec2(fxNoise(at * 1.9 + 4.0), fxNoise(at * 2.3 + 13.0));
  float chip = smoothstep(0.78, 0.84, fxNoise(bent)) * smoothstep(0.52, 0.7, fxCloud(at * 1.1 + 20.0)) * (1.0 - smoothstep(0.7, 1.7, up));
  return mix(paint, paint * 0.5 + vec3(0.12, 0.11, 0.095), 0.75 * chip * fine);
}`;

/** The hallway behind the glass over a house door: a lamp under the ceiling, and the stairs going up. `at` runs from 0 to 1. */
export const HALLWAY = /* glsl */ `
float hallway(vec2 at, float dice) {
  vec2 away = (at - vec2(0.3 + 0.4 * dice, 0.82)) * vec2(1.6, 0.9);
  float hall = 0.2 + 1.1 * exp(-dot(away, away) * 9.0);
  float along = dice < 0.5 ? at.x : 1.0 - at.x;
  float steps = 0.1 + 0.55 * floor(along * 7.0) / 7.0;
  return hall * (1.0 - 0.5 * (1.0 - smoothstep(steps - 0.02, steps + 0.02, at.y)));
}`;

export const LIT_ROOM = /* glsl */ `
float litRoom(vec2 at, float dice) {
  float kind = fract(dice * 53.0);
  vec2 lamp = vec2(0.25 + 0.5 * fract(dice * 29.0), 0.78);
  vec2 away = (at - lamp) * vec2(1.0, 0.8);
  float room = 0.34 + 1.0 * exp(-dot(away, away) * 6.0);
  // Furniture and the far wall's foot are darker.
  room *= 1.0 - 0.4 * (1.0 - smoothstep(0.22, 0.3, at.y + 0.1 * step(fract(dice * 71.0), at.x)));
  float side = abs(at.x - 0.5);
  float folds = 0.8 + 0.2 * sin(at.x * 46.0 + sin(at.x * 17.0 + dice * 40.0) * 1.6);
  float open = kind < 0.3 ? 0.0 : kind < 0.75 ? 0.2 + 0.14 * fract(dice * 97.0) : 1.0;
  float cloth = smoothstep(open - 0.015, open + 0.015, side);
  return mix(room, folds * (0.3 + 0.55 * exp(-dot(away, away) * 3.0)), cloth);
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
