import { MeshLambertMaterial } from 'three';
import { NOISE } from './glsl.ts';
import { night } from './night.ts';

/**
 * Walls with windows, shutters, shop fronts and worn plaster, drawn from the `facade`
 * attribute: bays across, floors up, wall number, building style.
 */
export function createBuildingMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = night;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 facade;\nvarying vec4 vFacade;\nvarying vec3 vSpot;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFacade = facade;\nvSpot = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
varying vec4 vFacade;
varying vec3 vSpot;
uniform float uNight;
vec3 windowLight = vec3(0.0);
${NOISE}
// 1 inside the box, 0 outside, with edges softened to one pixel.
float facadeBox(vec2 p, vec2 lo, vec2 hi, vec2 px) {
  vec2 a = smoothstep(lo - px, lo + px, p) * (1.0 - smoothstep(hi - px, hi + px, p));
  return a.x * a.y;
}
// A window opening. With arch = 1 its top is round.
float facadeOpening(vec2 p, vec2 lo, vec2 hi, vec2 px, float arch) {
  float box = facadeBox(p, lo, hi, px);
  float rise = 0.2;
  vec2 q = vec2((p.x - 0.5) / (0.5 * (hi.x - lo.x)), max(0.0, p.y - (hi.y - rise)) / rise);
  float soft = px.y / rise + 0.02;
  return box * mix(1.0, 1.0 - smoothstep(1.0 - soft, 1.0 + soft, length(q)), arch);
}
vec3 shutterColor(float style) {
  float k = floor(fract(style * 7.0) * 5.0);
  if (k < 1.0) return vec3(0.10, 0.20, 0.14);
  if (k < 2.0) return vec3(0.22, 0.12, 0.06);
  if (k < 3.0) return vec3(0.13, 0.22, 0.27);
  if (k < 4.0) return vec3(0.38, 0.33, 0.24);
  return vec3(0.17, 0.10, 0.07);
}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
if (vFacade.x < 0.0) {
  // Roofs and short walls: dusty patches.
  float dust = fxCloud(vSpot.xz * 0.35 + vSpot.y);
  diffuseColor.rgb *= 0.78 + 0.4 * dust;
} else {
  float style = vFacade.w;
  vec2 px = fwidth(vFacade.xy) * 0.7;
  float far = smoothstep(0.25, 0.7, max(px.x, px.y));
  float near = 1.0 - smoothstep(0.015, 0.06, max(px.x, px.y));
  vec2 cell = fract(vFacade.xy);
  vec3 id = vec3(floor(vFacade.xy), floor(vFacade.z + 0.5));
  float ground = 1.0 - step(1.0, vFacade.y);
  float dice = fract(sin(dot(id, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float dice2 = fract(dice * 91.7);

  // Plaster: broad patches, rain streaks from above, and dirt near the street.
  vec2 meters = vFacade.xy * vec2(3.4, 3.2) + vFacade.z * 13.7;
  vec3 wall = diffuseColor.rgb;
  float patches = fxCloud(meters * 0.22);
  float streaks = fxNoise(vec2(meters.x * 2.2, meters.y * 0.18));
  wall *= 0.86 + 0.26 * patches;
  wall *= 1.0 - 0.22 * smoothstep(0.55, 0.95, streaks) * (0.4 + style * 0.6);
  wall *= mix(1.0, 0.93 + 0.14 * fxNoise(meters * 14.0), near);
  wall *= 0.74 + 0.26 * smoothstep(0.0, 0.45, vFacade.y);
  // Soft shade under the ledge above the shops.
  wall *= 1.0 - 0.3 * smoothstep(0.88, 1.05, vFacade.y) * (1.0 - smoothstep(1.05, 1.07, vFacade.y));

  float halfWidth = mix(0.15 + 0.06 * fract(style * 3.7), 0.40, ground);
  vec2 lo = vec2(0.5 - halfWidth, mix(0.22, 0.0, ground));
  vec2 hi = vec2(0.5 + halfWidth, mix(0.80, 0.76, ground));
  float arch = step(0.68, fract(style * 5.3)) * (1.0 - ground);
  float glass = facadeOpening(cell, lo, hi, px, arch);
  float frame = facadeOpening(cell, lo - vec2(0.035, 0.03), hi + vec2(0.035, 0.03), px, arch);
  float sill = facadeBox(cell, vec2(lo.x - 0.07, lo.y - 0.055), vec2(hi.x + 0.07, lo.y - 0.015), px) * (1.0 - ground);
  float under = facadeBox(cell, vec2(lo.x - 0.07, lo.y - 0.13), vec2(hi.x + 0.07, lo.y - 0.055), px) * (1.0 - ground);

  // Glass: a little sky toward the top, and thin bars.
  vec3 pane = mix(vec3(0.05, 0.075, 0.09), vec3(0.17, 0.25, 0.30), smoothstep(lo.y, hi.y, cell.y) * (0.5 + 0.5 * dice2));
  float bars = max(
    1.0 - smoothstep(0.008, 0.008 + px.x * 2.0, abs(cell.x - 0.5)),
    1.0 - smoothstep(0.008, 0.008 + px.y * 2.0, abs(cell.y - mix(lo.y, hi.y, 0.68)))
  ) * (1.0 - ground);
  pane = mix(pane, vec3(0.45, 0.40, 0.31), bars);

  // Wooden shutters: open beside the window, or closed over it.
  vec3 wood = shutterColor(style) * (0.8 + 0.4 * dice2);
  float slats = 0.5 + 0.5 * sin(cell.y * 160.0);
  wood *= mix(0.85, 0.6 + 0.5 * slats, near);
  float hasShutters = step(0.3, fract(style * 11.3)) * (1.0 - ground);
  float closed = hasShutters * step(0.72, dice2);
  float leaf = halfWidth * 0.85;
  float open = (facadeBox(cell, vec2(lo.x - leaf, lo.y), vec2(lo.x - 0.012, hi.y), px)
    + facadeBox(cell, vec2(hi.x + 0.012, lo.y), vec2(hi.x + leaf, hi.y), px)) * hasShutters * (1.0 - closed) * (1.0 - arch);

  // Shops: some have their metal door rolled down.
  float rolled = ground * step(0.7, dice2);
  float ribs = 0.5 + 0.5 * sin(cell.y * 95.0);
  vec3 metal = mix(vec3(0.27, 0.28, 0.28), vec3(0.24, 0.30, 0.33), fract(dice * 13.0)) * mix(0.85, 0.65 + 0.4 * ribs, near);
  // Open shops: glass panels with goods behind them, over a painted base.
  vec3 inside = mix(vec3(0.20, 0.16, 0.12), vec3(0.15, 0.16, 0.17), fract(dice * 7.0));
  // Three shelves, each with a row of separate items in soft colors.
  vec2 shelfCell = vec2(cell.x * 16.0, (cell.y - 0.1) * 6.0);
  vec2 item = floor(shelfCell);
  vec2 inItem = fract(shelfCell);
  float itemDice = fxHash(item + id.xy * 3.1 + id.z);
  float stocked = step(0.25, itemDice) * step(shelfCell.y, 3.0) * step(0.0, shelfCell.y);
  float shape = step(abs(inItem.x - 0.5), 0.2 + 0.2 * itemDice) * step(inItem.y, 0.35 + 0.45 * fract(itemDice * 9.0)) * stocked;
  vec3 tint = mix(vec3(0.46, 0.38, 0.28), vec3(0.30 + 0.25 * fract(itemDice * 17.0), 0.30, 0.30 + 0.15 * fract(itemDice * 29.0)), 0.6);
  vec3 display = mix(inside, tint, shape * near);
  display *= mix(1.1, 0.6, smoothstep(0.1, 0.75, cell.y));
  // A faint slanted reflection makes it read as glass.
  display += 0.05 * smoothstep(0.35, 0.5, fract(cell.x * 0.8 + cell.y * 0.5 + dice)) * vec3(0.8, 1.0, 1.1);
  float panel = abs(fract((cell.x - lo.x) / (hi.x - lo.x) * 3.0 + 0.5) - 0.5);
  vec3 trim = shutterColor(fract(style + dice)) * 1.3;
  display = mix(display, trim, 1.0 - smoothstep(0.035, 0.035 + px.x * 8.0, panel));
  display = mix(display, trim, 1.0 - smoothstep(0.1, 0.1 + px.y * 2.0, cell.y));
  pane = mix(pane, mix(display, metal, rolled), ground);
  pane = mix(pane, wood, closed);

  vec3 detailed = wall * (1.0 - 0.28 * under);
  detailed = mix(detailed, wood, open);
  detailed = mix(detailed, diffuseColor.rgb * 1.12, max(frame * (1.0 - open), sill));
  // The top of an opening is in the shade of the wall.
  pane *= 1.0 - 0.45 * smoothstep(hi.y - 0.07, hi.y, cell.y);
  detailed = mix(detailed, pane, glass);

  // Far away a window is smaller than a pixel. Blend to the average to avoid shimmer.
  float cover = (hi.x - lo.x) * (hi.y - lo.y);
  diffuseColor.rgb = mix(detailed, mix(wall, vec3(0.13, 0.15, 0.16), cover), far);

  // Some windows are lit at night. Shops on the ground floor are lit more often.
  float share = mix(0.38, 0.75, ground);
  float lit = step(dice, share) * (1.0 - max(closed, rolled)) * (1.0 - bars * 0.7);
  vec3 warm = mix(vec3(1.0, 0.5, 0.16), vec3(1.0, 0.7, 0.34), fract(dice * 17.0));
  windowLight = warm * mix(glass * lit, share * 0.7 * cover, far) * uNight * 0.75;
  // Inside a lit shop the shelves stay visible.
  windowLight *= mix(vec3(1.0), clamp(pane * 3.2, 0.0, 1.2), ground * (1.0 - far));
}`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += windowLight;');
  };
  return material;
}
