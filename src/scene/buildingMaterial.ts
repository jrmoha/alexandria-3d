import { MeshLambertMaterial } from 'three';
import { NOISE } from './glsl.ts';
import { night } from './night.ts';
import { loaded, surface } from './surfaces.ts';

/**
 * Walls with windows, shutters, shop fronts and worn plaster, drawn from the `facade`
 * attribute: bays across, floors up, wall number, number of floors. The rest is per building.
 */
export function createBuildingMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uNight: night, uLoaded: loaded, uPlaster: surface('plaster'), uPeeling: surface('peeling'), uRelief: surface('peeling-relief'),
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 facade;
attribute vec4 look;
attribute vec4 wood;
attribute vec4 trim;
varying vec4 vFacade;
varying vec3 vSpot;
flat varying vec4 vLook;
flat varying vec4 vWood;
flat varying vec4 vTrim;
varying vec3 vOut;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFacade = facade;\nvSpot = position;\nvLook = look;\nvWood = wood;\nvTrim = trim;\nvOut = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
varying vec4 vFacade;
varying vec3 vSpot;
flat varying vec4 vLook;
flat varying vec4 vWood;
flat varying vec4 vTrim;
varying vec3 vOut;
uniform float uNight;
uniform float uLoaded;
uniform sampler2D uPlaster;
uniform sampler2D uPeeling;
uniform sampler2D uRelief;
vec2 wallRelief = vec2(0.0);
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
  float rise = 0.24 * (hi.y - lo.y);
  vec2 q = vec2((p.x - 0.5) / (0.5 * (hi.x - lo.x)), max(0.0, p.y - (hi.y - rise)) / rise);
  float soft = px.y / rise + 0.02;
  return box * mix(1.0, 1.0 - smoothstep(1.0 - soft, 1.0 + soft, length(q)), arch);
}
// The colors of shop frames.
vec3 shopTrim(float k) {
  k = floor(fract(k * 7.0) * 5.0);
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
  float style = fract(vFacade.z * 0.137);
  float wear = vWood.a;
  float isWide = 1.0 - step(0.5, abs(vLook.y - 1.0));
  vec2 px = fwidth(vFacade.xy) * 0.7;
  float far = smoothstep(0.25, 0.7, max(px.x, px.y));
  float near = 1.0 - smoothstep(0.015, 0.06, max(px.x, px.y));
  vec2 cell = fract(vFacade.xy);
  vec3 id = vec3(floor(vFacade.xy), floor(vFacade.z + 0.5));
  float street = 1.0 - step(1.0, vFacade.y);
  // Shops fill the ground floor, except where the photos show windows or columns.
  float ground = street * (1.0 - step(0.5, vTrim.a));
  float dice = fract(sin(dot(id, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float dice2 = fract(dice * 91.7);

  // Plaster: broad patches, rain streaks from above, and dirt near the street.
  vec2 meters = vFacade.xy * vec2(3.4, 4.0) + vFacade.z * 13.7;
  vec3 wall = diffuseColor.rgb;
  float patches = fxCloud(meters * 0.22);
  float streaks = fxNoise(vec2(meters.x * 2.2, meters.y * 0.18));
  wall *= 0.86 + 0.26 * patches;
  wall *= 1.0 - 0.22 * smoothstep(0.55, 0.95, streaks) * (0.3 + wear * 0.8);
  // Real plaster: stains everywhere, and paint that has come off where the wall is worn.
  float stains = dot(texture2D(uPlaster, meters * 0.31).rgb, vec3(0.333)) / 0.216;
  wall *= mix(1.0, mix(0.8, 1.2, clamp(stains * 0.5, 0.0, 1.0)), uLoaded * (0.35 + 0.65 * wear));
  float stripe = step(1.5, vLook.y) * step(1.08, vFacade.y) * (1.0 - step(1.92, vFacade.y)) * step(0.62, fract(vFacade.y * 7.0));
  wall = mix(wall, vTrim.rgb * 0.96, stripe);
  vec3 flake = texture2D(uPeeling, meters * 0.42).rgb;
  float gone = 1.0 - smoothstep(0.16, 0.36, dot(flake, vec3(0.333)));
  float worn = smoothstep(0.82 - 0.5 * wear, 1.0 - 0.45 * wear, fxCloud(meters * 0.33 + 5.0) + 0.16 * (1.0 - smoothstep(0.0, 1.6, vFacade.y)));
  float bareWall = gone * worn * uLoaded;
  wall = mix(wall, wall * 0.35 + vec3(0.115, 0.095, 0.07), bareWall * 0.85);
  wallRelief = (texture2D(uRelief, meters * 0.42).xy * 2.0 - 1.0) * (0.25 + 0.9 * worn) * near * uLoaded;
  wall *= 0.74 + 0.26 * smoothstep(0.0, 0.45, vFacade.y);
  // Soft shade under the ledge above the shops.
  wall *= 1.0 - 0.3 * smoothstep(0.88, 1.05, vFacade.y) * (1.0 - smoothstep(1.05, 1.07, vFacade.y));

  float bare = street * step(1.5, vTrim.a);
  float halfWidth = mix(vLook.x * (1.0 - bare), 0.40, ground);
  vec2 lo = vec2(0.5 - halfWidth, mix(mix(0.2, 0.3, isWide), 0.0, ground));
  vec2 hi = vec2(0.5 + halfWidth, mix(mix(0.8, 0.78, isWide), 0.76, ground));
  float hasWindow = step(0.01, halfWidth);
  float arch = step(1.0, mod(floor(vLook.w / exp2(id.y) + 0.001), 2.0)) * (1.0 - ground);
  float glass = facadeOpening(cell, lo, hi, px, arch) * hasWindow;
  float frame = facadeOpening(cell, lo - vec2(0.035, 0.03), hi + vec2(0.035, 0.03), px, arch) * hasWindow;
  float sill = facadeBox(cell, vec2(lo.x - 0.07, lo.y - 0.055), vec2(hi.x + 0.07, lo.y - 0.015), px) * (1.0 - ground) * hasWindow;
  float under = facadeBox(cell, vec2(lo.x - 0.07, lo.y - 0.13), vec2(hi.x + 0.07, lo.y - 0.055), px) * (1.0 - ground) * hasWindow;

  // Stone blocks where the front has columns.
  vec2 block = vec2(meters.x / 1.5 + 0.5 * mod(floor(meters.y / 0.75), 2.0), meters.y / 0.75);
  vec2 joint = abs(fract(block) - 0.5);
  float stoneWall = step(1.5, vTrim.a);
  wall *= 1.0 - stoneWall * mix(0.0, 0.3, near) * smoothstep(0.46, 0.49, max(joint.x, joint.y));
  wall *= 1.0 + stoneWall * 0.16 * (fxHash(floor(block)) - 0.5);

  // Glass: a little sky toward the top, and thin bars.
  vec3 pane = mix(vec3(0.05, 0.075, 0.09), vec3(0.17, 0.25, 0.30), smoothstep(lo.y, hi.y, cell.y) * (0.5 + 0.5 * dice2));
  float bars = max(
    1.0 - smoothstep(0.008, 0.008 + px.x * 2.0, abs(cell.x - 0.5)),
    1.0 - smoothstep(0.008, 0.008 + px.y * 2.0, abs(cell.y - mix(lo.y, hi.y, 0.68)))
  ) * (1.0 - ground);
  pane = mix(pane, vec3(0.45, 0.40, 0.31), bars);

  // Wooden shutters: open beside the window, or closed over it.
  float state = mod(id.x * 7.0 + id.y * id.y * 3.0 + id.z * 5.0 + id.x * id.y, 11.0);
  vec3 wood = vWood.rgb * (0.8 + 0.07 * mod(state, 4.0));
  float slats = 0.5 + 0.5 * sin(cell.y * 160.0);
  wood *= mix(0.85, 0.6 + 0.5 * slats, near);
  // The same rule as windowState() and shutterAt(), so nearby 3D shutters cover these.
  float canClose = (1.0 - ground) * (1.0 - arch) * (1.0 - isWide);
  float closed = canClose * (1.0 - step(floor(vLook.z / 16.0) - 0.5, state));
  float isOpen = canClose * (1.0 - closed) * (1.0 - step(mod(vLook.z, 16.0) - 0.5, state));
  float leaf = halfWidth;
  float open = (facadeBox(cell, vec2(lo.x - leaf, lo.y), vec2(lo.x - 0.012, hi.y), px)
    + facadeBox(cell, vec2(hi.x + 0.012, lo.y), vec2(hi.x + leaf, hi.y), px)) * isOpen;

  // Shops: some have their metal door rolled down.
  float rolled = ground * step(0.7, dice2);
  float ribs = 0.5 + 0.5 * sin(cell.y * 95.0);
  vec3 metal = mix(vec3(0.27, 0.28, 0.28), vec3(0.24, 0.30, 0.33), fract(dice * 13.0)) * mix(0.85, 0.65 + 0.4 * ribs, near);
  // Open shops: glass panels with goods behind them, over a painted base.
  // Some are dark with warm light at the back, some are bright and white.
  float bright = step(0.8, fract(dice * 11.0));
  vec3 inside = mix(mix(vec3(0.075, 0.055, 0.04), vec3(0.05, 0.055, 0.06), fract(dice * 7.0)), vec3(0.34, 0.33, 0.30), bright);
  inside += vec3(0.10, 0.07, 0.03) * (1.0 - smoothstep(0.0, 0.5, abs(cell.x - 0.5) + abs(cell.y - 0.5)));
  // Three shelves, each with a row of separate items in soft colors.
  vec2 shelfCell = vec2(cell.x * 16.0, (cell.y - 0.1) * 6.0);
  vec2 item = floor(shelfCell);
  vec2 inItem = fract(shelfCell);
  float itemDice = fxHash(item + id.xy * 3.1 + id.z);
  float stocked = step(0.25, itemDice) * step(shelfCell.y, 3.0) * step(0.0, shelfCell.y);
  float shape = step(abs(inItem.x - 0.5), 0.2 + 0.2 * itemDice) * step(inItem.y, 0.35 + 0.45 * fract(itemDice * 9.0)) * stocked;
  vec3 tint = 0.06 + 0.5 * vec3(fract(itemDice * 17.0), fract(itemDice * 23.0), fract(itemDice * 29.0));
  tint = mix(vec3(dot(tint, vec3(0.333))), tint, 0.55);
  vec3 display = mix(inside, tint * mix(vec3(0.75, 0.62, 0.45), vec3(0.75), fract(itemDice * 5.0)), shape * near * 0.75);
  display *= mix(1.1, 0.6, smoothstep(0.1, 0.75, cell.y));
  // A faint slanted reflection makes it read as glass.
  display += 0.03 * smoothstep(0.35, 0.5, fract(cell.x * 0.8 + cell.y * 0.5 + dice)) * vec3(0.8, 1.0, 1.1);
  float panel = abs(fract((cell.x - lo.x) / (hi.x - lo.x) * 3.0 + 0.5) - 0.5);
  vec3 trim = shopTrim(fract(style + dice)) * 1.3;
  display = mix(display, trim, 1.0 - smoothstep(0.035, 0.035 + px.x * 8.0, panel));
  display = mix(display, trim, 1.0 - smoothstep(0.1, 0.1 + px.y * 2.0, cell.y));
  pane = mix(pane, mix(display, metal, rolled), ground);
  pane = mix(pane, wood, closed);

  vec3 detailed = wall * (1.0 - 0.28 * under);
  detailed = mix(detailed, wood, open);
  detailed = mix(detailed, vTrim.rgb, max(frame * (1.0 - open), sill));
  // The top of an opening is in the shade of the wall.
  pane *= 1.0 - 0.45 * smoothstep(hi.y - 0.07, hi.y, cell.y);
  detailed = mix(detailed, pane, glass);
  wallRelief *= 1.0 - max(glass, open);

  // Far away a window is smaller than a pixel. Blend to the average to avoid shimmer.
  float cover = (hi.x - lo.x) * (hi.y - lo.y);
  float shuttered = canClose * floor(vLook.z / 16.0) / 11.0;
  diffuseColor.rgb = mix(detailed, mix(wall, mix(vec3(0.13, 0.15, 0.16), vWood.rgb, shuttered), cover), far);

  // Some windows are lit at night. Shops on the ground floor are lit more often.
  float share = mix(0.38, 0.75, ground);
  float lit = step(dice, share) * (1.0 - max(closed, rolled)) * (1.0 - bars * 0.7);
  vec3 warm = mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.62, 0.24), fract(dice * 17.0));
  windowLight = warm * mix(glass * lit, share * 0.7 * cover, far) * uNight * 0.42;
  // Inside a lit shop the shelves stay visible.
  windowLight *= mix(vec3(1.0), clamp(pane * 3.2, 0.0, 1.2), ground * (1.0 - far));
}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
if (abs(vOut.y) < 0.5) {
  vec3 along = normalize(cross(vec3(0.0, 1.0, 0.0), vOut));
  normal = normalize(normal + (viewMatrix * vec4(along * wallRelief.x + vec3(0.0, wallRelief.y, 0.0), 0.0)).xyz);
}`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += windowLight;');
  };
  return material;
}
