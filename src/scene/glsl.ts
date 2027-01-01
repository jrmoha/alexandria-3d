import { TALLEST } from './roofs.ts';
import { PILLAR } from './terminal.ts';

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
 * street and small chips. `at` is meters along and up the front, `up` meters above the street. `wet` is 0 for paint that stands
 * under a roof, where nothing drips. Needs NOISE.
 */
export const WORN_PAINT = /* glsl */ `
vec3 wornPaint(vec3 paint, vec2 at, float up, float wet) {
  float fine = 1.0 - smoothstep(0.02, 0.09, max(fwidth(at.x), fwidth(at.y)));
  float grey = dot(paint, vec3(0.2126, 0.7152, 0.0722));
  float faded = smoothstep(0.38, 0.72, fxCloud(at * vec2(0.8, 0.6) + 3.0));
  paint = mix(paint, mix(paint, vec3(grey), 0.4) * 1.2 + 0.018, 0.6 * faded);
  float thread = smoothstep(0.42, 0.95, fxNoise(vec2(at.x * 9.0, at.y * 0.7))) * smoothstep(0.35, 0.7, fxNoise(vec2(at.x * 1.3, at.y * 0.3 + 9.0)));
  paint *= 1.0 - 0.42 * thread * wet;
  float splash = 1.0 - smoothstep(0.0, 0.95, up - 0.15 + 0.5 * fxNoise(vec2(at.x * 3.0, 2.0)));
  paint = mix(paint, vec3(0.27, 0.235, 0.18), 0.34 * splash);
  // Bags, feet and doors knock the paint off, so there is little of it higher up.
  // Turned and bent, because the noise nearly repeats itself every three steps, which shows as an even row along the ground.
  vec2 bent = mat2(0.8, 0.6, -0.6, 0.8) * (at * vec2(27.0, 19.0)) + 5.0 * vec2(fxNoise(at * 1.9 + 4.0), fxNoise(at * 2.3 + 13.0));
  float chip = smoothstep(0.78, 0.84, fxNoise(bent)) * smoothstep(0.52, 0.7, fxCloud(at * 1.1 + 20.0)) * (1.0 - smoothstep(0.7, 1.7, up));
  return mix(paint, paint * 0.5 + vec3(0.12, 0.11, 0.095), 0.75 * chip * fine);
}
vec3 wornPaint(vec3 paint, vec2 at, float up) { return wornPaint(paint, at, up, 1.0); }`;

/** How far it is around a round column of the station, in meters. */
export const ROUND_COLUMN = Math.PI * 2 * PILLAR;

/**
 * Old concrete and painted columns. `at` is the spot in the world, so no two columns get the same marks, `facing` the way
 * the surface looks, `way` the direction of the building, and `top` the height the rain runs down from. Floors have joints
 * across `way`, and along it too with `both`. `column` is how many meters around a round column a spot is, from 0 at its
 * seam, plus 10 for every column before it, or -1 for flat sides. Needs NOISE.
 */
export const WORN_CONCRETE = /* glsl */ `
float concreteLine(float along, float every, float wide, float pixel) {
  float away = (0.5 - abs(fract(along / every) - 0.5)) * every;
  return (1.0 - smoothstep(wide, wide + pixel, away)) * min(1.0, 2.0 * wide / pixel);
}
vec3 wornConcrete(vec3 color, vec3 at, vec3 facing, vec2 way, float both, float top, float column) {
  float pixel = max(max(fwidth(at.x), fwidth(at.z)), max(fwidth(at.y), 0.0005));
  float fine = 1.0 - smoothstep(0.015, 0.08, pixel);
  vec2 p = vec2(dot(at.xz, way), dot(at.xz, vec2(-way.y, way.x)));
  if (facing.y > 0.5) {
    vec2 slab = floor(p / 2.5) * vec2(1.0, both);
    color *= 0.93 + 0.12 * fxHash(slab + 3.0);
    color *= 1.0 - 0.38 * smoothstep(0.42, 0.74, fxCloud(p * 0.62 + 40.0));
    color *= 1.0 - 0.22 * smoothstep(0.55, 0.72, fxCloud(p * 2.3 + 9.0)) * mix(0.5, 1.0, fine);
    color *= 1.0 - 0.24 * smoothstep(0.7, 0.98, fxCloud(p * 11.0 + 3.0 * fxNoise(p * 1.7)) + 0.12) * fine;
    float joint = max(concreteLine(p.x, 2.5, 0.012, pixel), both * concreteLine(p.y, 2.5, 0.012, pixel));
    return color * (1.0 - 0.6 * joint);
  }
  if (facing.y < -0.5) {
    // The boards it was cast on, and water that came through and dried with a pale rim.
    color *= 1.0 + (fxHash(vec2(floor(p.y / 0.3), floor(p.x / 3.0 + 0.37 * floor(p.y / 0.3)))) - 0.5) * 0.14;
    color *= 1.0 - 0.3 * concreteLine(p.y, 0.3, 0.005, pixel);
    float damp = fxCloud(p * 0.5 + 31.0) + 0.16 * fxCloud(p * 4.0);
    color *= 1.0 - 0.34 * smoothstep(0.58, 0.8, damp);
    return color * (1.0 + 0.16 * smoothstep(0.5, 0.6, damp) * (1.0 - smoothstep(0.6, 0.7, damp)) * (0.4 + 0.9 * fxNoise(p * 1.9 + 3.0)));
  }
  // The pattern of threads hangs on the spot on the ground, so they run straight down, around a round column as well.
  vec2 turned = mat2(0.8, 0.6, -0.6, 0.8) * at.xz;
  float below = max(top - at.y, 0.0);
  // In groups, and each of its own length. The edge of a roof is low, so they are shorter there.
  float reach = (0.15 + 1.6 * fxNoise(turned * 5.3 + 5.0)) * (top > 3.5 ? 0.5 : 1.0);
  float group = smoothstep(0.22, 0.68, fxNoise(turned * 1.15 + 60.0));
  float thread = smoothstep(0.35, 0.9, fxNoise(turned * 13.0 + 0.3 * at.y)) * group * (1.0 - smoothstep(0.0, reach, below));
  color *= 1.0 - 0.6 * thread * mix(0.6, 1.0, fine);
  color *= 1.0 - 0.3 * (1.0 - smoothstep(0.0, 0.2, below + 0.12 * fxNoise(turned * 6.0)));
  // Every side has its own pattern, or it would be mirrored at the corners. Nothing crosses the seam of a round column.
  vec2 around = vec2(column >= 0.0 ? column : abs(dot(facing.xz, way)) > 0.5 ? p.y + 37.0 : p.x, at.y);
  float seam = mod(max(column, 0.0), 10.0);
  float whole = column < 0.0 ? 1.0 : smoothstep(0.0, 0.15, min(seam, ${ROUND_COLUMN.toFixed(3)} - seam));
  float up = at.y - 0.2;
  float grey = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = mix(color, mix(color, vec3(grey), 0.35) * 1.18, 0.6 * whole * smoothstep(0.42, 0.7, fxCloud(around * vec2(1.1, 0.8) + 17.0)));
  float high = 0.45 + 1.3 * fxNoise(turned * 1.9 + 21.0);
  float splash = 1.0 - smoothstep(0.0, high, up + 0.22 * fxNoise(turned * 7.0));
  // The low side of a floor is all foot. It would be one black band.
  splash *= up > -0.012 ? 0.85 : 0.1 + 0.6 * smoothstep(0.3, 0.75, fxCloud(vec2(around.x * 1.3, at.y * 5.0) + 8.0));
  color = mix(color, vec3(0.075, 0.066, 0.052), splash);
  // Paint that came off low down, where bags and feet touch it.
  vec2 bent = around * 9.0 + 3.0 * vec2(fxNoise(around * 2.1 + 4.0), fxNoise(around * 2.7 + 13.0));
  float chip = smoothstep(0.7, 0.78, fxCloud(bent) + 0.07 * (fxNoise(around * 60.0) - 0.5)) * (1.0 - smoothstep(0.9, 2.1, up)) * step(0.0, up);
  return mix(color, vec3(0.27, 0.235, 0.18), 0.5 * chip * whole * mix(0.3, 1.0, fine));
}
/** The painted edge of a platform: shoes have worn the paint down to the concrete. */
vec3 wornEdge(vec3 paint, vec3 at, vec3 facing, vec2 way) {
  float pixel = max(fwidth(at.x), fwidth(at.z));
  float fine = 1.0 - smoothstep(0.015, 0.08, pixel);
  vec2 flatOn = vec2(dot(at.xz, way), dot(at.xz, vec2(-way.y, way.x)));
  vec2 p = mat2(0.8, 0.6, -0.6, 0.8) * (abs(facing.y) > 0.5 ? flatOn : vec2(flatOn.x + flatOn.y, at.y));
  paint *= 1.0 - 0.42 * smoothstep(0.35, 0.75, fxCloud(p * 1.4 + 6.0));
  float bare = fxCloud(p * 11.0 + 4.0 * vec2(fxNoise(p * 2.3), fxNoise(p * 2.9 + 8.0))) * 0.5 + fxCloud(p * 0.9 + 50.0) * 0.5;
  paint = mix(paint, vec3(0.30, 0.27, 0.22), 0.75 * smoothstep(0.55, mix(0.74, 0.61, fine), bare));
  return paint * (1.0 - 0.35 * (1.0 - smoothstep(0.02, 0.16, at.y)));
}`;

/**
 * Old bricks, 12 rows of 4 in a square meter as in the drawing of Terminal.tsx: some baked darker, pale salt, dark patches and
 * dirt at the foot. `at` is meters along and up the wall, `side` another number for every wall, and `top` the height the rain
 * runs down from, or 0 under a roof. Needs NOISE.
 */
export const WORN_BRICK = /* glsl */ `
vec3 wornBrick(vec3 color, vec2 at, float side, float top) {
  float pixel = max(max(fwidth(at.x), fwidth(at.y)), 0.0005);
  float fine = 1.0 - smoothstep(0.015, 0.08, pixel);
  float row = floor(-at.y * 12.0);
  vec2 one = vec2(floor(at.x * 4.0 - 0.5 * mod(row, 2.0)) + side * 31.0, row);
  float baked = fxHash(one * 0.37 + 11.0);
  color *= 1.0 + ((baked - 0.5) * 0.34 - 0.3 * step(0.93, baked)) * fine;
  vec2 p = vec2(at.x + side * 17.3, at.y);
  color *= 1.0 - 0.14 * fine * smoothstep(0.45, 0.8, fxNoise(p * 31.0));
  color *= 1.0 - 0.42 * smoothstep(0.45, 0.74, fxCloud(p * vec2(0.75, 0.6) + 40.0));
  float grey = dot(color, vec3(0.2126, 0.7152, 0.0722));
  float salt = smoothstep(0.5, 0.74, fxCloud(p * vec2(0.9, 1.2) + 12.0)) * (0.55 + 0.45 * fxNoise(p * 9.0));
  color = mix(color, mix(color, vec3(grey), 0.5) * 1.45 + 0.03, 0.6 * salt);
  if (top > 0.0) {
    float below = max(top - at.y, 0.0);
    float reach = 0.5 + 3.2 * fxNoise(vec2(p.x * 2.3, 5.0));
    float thread = smoothstep(0.3, 0.85, fxNoise(vec2(p.x * 7.0, at.y * 0.25))) * (1.0 - smoothstep(0.0, reach, below));
    color *= 1.0 - 0.55 * thread * mix(0.7, 1.0, fine);
  }
  float splash = 1.0 - smoothstep(0.0, 0.5 + 0.8 * fxNoise(vec2(p.x * 1.9, 21.0)), at.y - 0.18 + 0.2 * fxNoise(p * 6.0));
  return mix(color, vec3(0.075, 0.062, 0.048), 0.78 * splash);
}`;

/**
 * Old sheet metal signs: bleached by the sun, with dirt that runs down and rust that starts at the edges and the bolts.
 * `at` is meters along the wall and up, so that the board and the bars on it share their marks. `board` is the spot on the box
 * and its size, and `sheet` says whether the box is the board itself. Needs NOISE.
 */
export const WORN_SIGN = /* glsl */ `
vec3 wornSign(vec3 paint, vec2 at, vec4 board, bool sheet) {
  float pixel = max(fwidth(at.x), fwidth(at.y));
  float fine = 1.0 - smoothstep(0.01, 0.06, pixel);
  // Changes so slowly that each sign has its own age.
  float age = smoothstep(0.3, 0.75, fxNoise(at * 0.37 + 71.0));
  float grey = dot(paint, vec3(0.2126, 0.7152, 0.0722));
  float bleached = (0.12 + 0.5 * age) * (0.5 + 0.8 * fxCloud(at * 1.7 + 12.0));
  paint = mix(paint, mix(vec3(grey), vec3(0.42, 0.40, 0.35), 0.45), bleached * (sheet ? 0.55 : 0.8));
  float run = smoothstep(0.38, 0.85, fxNoise(vec2(at.x * 15.0, at.y * 0.9))) * smoothstep(0.25, 0.65, fxNoise(vec2(at.x * 2.3, at.y * 0.4 + 30.0)));
  paint *= 1.0 - (0.14 + 0.46 * age) * run;
  paint *= 0.84 + 0.26 * fxCloud(at * 3.1 + 44.0);
  // Flakes of paint are gone, from the letters first.
  float flake = smoothstep(0.78 - 0.2 * age, 0.84 - 0.2 * age, fxCloud(at * 11.0 + 3.0 * fxNoise(at * 2.3)));
  paint = mix(paint, sheet ? vec3(0.20, 0.125, 0.08) : vec3(0.36, 0.33, 0.28), (sheet ? 0.45 : 0.6) * flake * mix(0.4, 1.0, fine));
  if (sheet) {
    vec2 rim = (0.5 - abs(board.xy)) * board.zw;
    float eaten = min(rim.x, rim.y) + 0.05 * (fxCloud(at * 9.0 + 5.0) - 0.5);
    float rust = (1.0 - smoothstep(0.0, 0.03 + 0.05 * age, eaten)) * (0.25 + 0.75 * age);
    // Two bolts hold it, and water carries their rust down.
    float bolt = abs(abs(board.x) - 0.36) * board.z + 0.012 * fxNoise(at * 20.0);
    float under = (0.5 - board.y) * board.w;
    rust = max(rust, (1.0 - smoothstep(0.008, 0.035, bolt)) * (1.0 - smoothstep(0.1, 0.25 + 0.4 * fxNoise(at * vec2(1.3, 0.0) + 8.0), under)) * (0.2 + 0.7 * age));
    paint = mix(paint, vec3(0.17, 0.075, 0.032) * (0.7 + 0.6 * fxNoise(at * 23.0)), 0.85 * rust);
  }
  return paint;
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
