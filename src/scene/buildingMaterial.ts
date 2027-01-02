import { MeshStandardMaterial } from 'three';
import { LIT_ROOM, MIRROR, NOISE, SKY } from './glsl.ts';
import { roofs } from './roofs.ts';
import { sky } from './skyLight.ts';
import { loaded, surface } from './surfaces.ts';

/** How rough each surface is: 0 is a mirror, 1 is chalk. */
const ROUGH = { roof: 0.95, plaster: 0.9, paint: 0.6, glass: 0.12 };
/** Glass mirrors on both faces and the room behind it is dark, so it shows more than one plain surface would. */
const MIRRORING = 2.4;

/**
 * Walls with windows, shutters, shop fronts and worn plaster, drawn from the `facade`
 * attribute: bays across, floors up, wall number, and 1 where people repainted their own part. The rest is per building.
 */
export function createBuildingMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: ROUGH.roof });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      ...sky, ...roofs, uLoaded: loaded, uPlaster: surface('plaster'), uPeeling: surface('peeling'), uRelief: surface('peeling-relief'),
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
uniform float uLoaded;
uniform sampler2D uPlaster;
uniform sampler2D uPeeling;
uniform sampler2D uRelief;
vec2 wallRelief = vec2(0.0);
vec3 windowLight = vec3(0.0);
// How rough this spot is, how much of it is glass, and how its pane leans.
float rough = ${ROUGH.roof.toFixed(2)};
float glassy = 0.0;
float sheen = 1.0;
vec2 lean = vec2(0.0);
${NOISE}
${SKY}
${MIRROR}
${LIT_ROOM}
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
}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
if (vFacade.x < 0.0) {
  // Roofs and short walls: dusty patches.
  float dust = fxCloud(vSpot.xz * 0.35 + vSpot.y);
  diffuseColor.rgb *= 0.78 + 0.4 * dust;
  // Dark patches of tar, and the lines of big roof tiles.
  float level = step(0.9, vOut.y);
  diffuseColor.rgb *= 1.0 - level * 0.2 * smoothstep(0.50, 0.75, fxCloud(vSpot.xz * 0.16 + 9.0));
  vec2 seam = abs(fract(vSpot.xz / 2.5) - 0.5);
  float fine = 1.0 - smoothstep(0.02, 0.1, max(fwidth(vSpot.x), fwidth(vSpot.z)));
  diffuseColor.rgb *= 1.0 - level * fine * 0.16 * smoothstep(0.485, 0.495, max(seam.x, seam.y));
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
  // A stone front counts as one tall floor, so its height comes in real meters. Otherwise everything on it would be stretched.
  float stoneWall = step(1.5, vTrim.a);
  float up = mix(vFacade.y, vSpot.y / 4.0, stoneWall);
  vec2 meters = vec2(vFacade.x * 3.4, up * 4.0) + vFacade.z * 13.7;
  vec3 wall = diffuseColor.rgb;
  // Some flats have their own paint, up to a sharp edge.
  float flat2 = fxHash(vec2(floor(id.x * 0.5) * 3.7 + id.z, id.y * 5.3 + 1.0));
  vec3 fresh = mix(vec3(0.66, 0.58, 0.42), mix(vec3(0.42, 0.50, 0.50), vec3(0.60, 0.36, 0.26), step(0.5, fract(flat2 * 80.0))), step(0.4, fract(flat2 * 31.0)));
  wall = mix(wall, fresh, step(flat2, 0.09) * vFacade.w * (1.0 - street) * 0.6);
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
  float worn = smoothstep(0.82 - 0.5 * wear, 1.0 - 0.45 * wear, fxCloud(meters * 0.33 + 5.0) + 0.16 * (1.0 - smoothstep(0.0, 1.6, up)));
  float bareWall = gone * worn * uLoaded;
  wall = mix(wall, wall * 0.35 + vec3(0.115, 0.095, 0.07), bareWall * 0.85);
  wallRelief = (texture2D(uRelief, meters * 0.42).xy * 2.0 - 1.0) * (0.25 + 0.9 * worn) * near * uLoaded;
  wall *= 0.74 + 0.26 * smoothstep(0.0, 0.45, up);
  // Soft shade under the ledge above the shops.
  wall *= 1.0 - (1.0 - stoneWall) * 0.3 * smoothstep(0.88, 1.05, vFacade.y) * (1.0 - smoothstep(1.05, 1.07, vFacade.y));

  float bare = street * step(1.5, vTrim.a);
  // Doors and shop windows are drawn by shops/material.ts, so the wall behind them is plain.
  float halfWidth = vLook.x * (1.0 - bare) * (1.0 - ground);
  vec2 lo = vec2(0.5 - halfWidth, mix(mix(0.2, 0.3, isWide), 0.0, ground));
  vec2 hi = vec2(0.5 + halfWidth, mix(mix(0.8, 0.78, isWide), 0.76, ground));
  float hasWindow = step(0.01, halfWidth);
  float arch = step(1.0, mod(floor(vLook.w / exp2(id.y) + 0.001), 2.0)) * (1.0 - ground);
  float glass = facadeOpening(cell, lo, hi, px, arch) * hasWindow;
  float frame = facadeOpening(cell, lo - vec2(0.035, 0.03), hi + vec2(0.035, 0.03), px, arch) * hasWindow;
  float sill = facadeBox(cell, vec2(lo.x - 0.07, lo.y - 0.055), vec2(hi.x + 0.07, lo.y - 0.015), px) * (1.0 - ground) * hasWindow;
  float under = facadeBox(cell, vec2(lo.x - 0.07, lo.y - 0.13), vec2(hi.x + 0.07, lo.y - 0.055), px) * (1.0 - ground) * hasWindow;

  // Stone blocks where the front has columns: 1.7 by 0.75 m, each row moved by half a block. Their tones differ, and the joints are thin.
  vec2 block = vec2(vFacade.x * 2.0 + 0.5 * mod(floor(vSpot.y / 0.75), 2.0), vSpot.y / 0.75);
  vec2 joint = (0.5 - abs(fract(block) - 0.5)) * vec2(1.7, 0.75);
  float pixel = max(max(px.x * 3.4, fwidth(vSpot.y)), 0.01);
  float seam = (1.0 - smoothstep(0.5 * pixel, 1.5 * pixel, min(joint.x, joint.y))) * min(1.0, 0.02 / pixel);
  wall *= 1.0 - stoneWall * 0.45 * seam;
  wall *= 1.0 + stoneWall * 0.2 * (fxHash(floor(block) + vFacade.z) - 0.5);

  // Glass: the dark room behind it, and thin bars. What it mirrors is added with the light.
  vec3 pane = mix(vec3(0.030, 0.036, 0.040), vec3(0.075, 0.080, 0.078), dice2);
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

  pane = mix(pane, wood, closed);

  vec3 detailed = wall * (1.0 - 0.28 * under);
  detailed = mix(detailed, wood, open);
  detailed = mix(detailed, vTrim.rgb, max(frame * (1.0 - open), sill));
  // The top of an opening is in the shade of the wall.
  pane *= 1.0 - 0.45 * smoothstep(hi.y - 0.07, hi.y, cell.y);
  detailed = mix(detailed, pane, glass);
  wallRelief *= 1.0 - max(glass, open);
  float clear = glass * (1.0 - bars) * (1.0 - closed) * (1.0 - open);
  rough = mix(mix(${ROUGH.plaster.toFixed(2)}, ${ROUGH.paint.toFixed(2)}, max(open, glass)), ${ROUGH.glass.toFixed(2)}, clear);
  // Dusty old paint hardly shines, and on dark wood any shine would look like fading.
  sheen = 1.0 - 0.92 * max(open, glass * closed);
  // The two halves of an old window never close quite the same, so each mirrors another bit of the sky.
  lean = (vec2(fxHash(id.xy + id.z * 1.7 + step(0.5, cell.x) * 5.3), dice2) - 0.5) * vec2(0.10, 0.07) * clear;

  // Far away a window is smaller than a pixel. Blend to the average to avoid shimmer.
  float cover = (hi.x - lo.x) * (hi.y - lo.y);
  float shuttered = canClose * floor(vLook.z / 16.0) / 11.0;
  diffuseColor.rgb = mix(detailed, mix(wall, mix(vec3(0.13, 0.15, 0.16), vWood.rgb, shuttered), cover), far);
  // One rough wall from far away, or single panes would sparkle.
  rough = mix(rough, ${ROUGH.plaster.toFixed(2)}, far);
  glassy = mix(clear, cover * hasWindow * (1.0 - shuttered), far);

  // Some windows are lit at night.
  float share = 0.38 * (1.0 - ground);
  float lit = step(dice, share) * (1.0 - closed) * (1.0 - bars * 0.7);
  vec3 warm = mix(vec3(1.0, 0.42, 0.10), vec3(1.0, 0.62, 0.24), fract(dice * 17.0));
  float room = uNight > 0.0 ? litRoom(clamp((cell - lo) / max(hi - lo, vec2(0.01)), 0.0, 1.0), dice2) : 0.0;
  windowLight = warm * mix(glass * lit * room, share * 0.7 * 0.62 * cover, far) * uNight * 0.42;
}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
if (abs(vOut.y) < 0.5) {
  vec3 along = normalize(cross(vec3(0.0, 1.0, 0.0), vOut));
  normal = normalize(normal + (viewMatrix * vec4(along * wallRelief.x + vec3(0.0, wallRelief.y, 0.0), 0.0)).xyz);
  normal = normalize(normal + (viewMatrix * vec4(along * lean.x + vec3(0.0, lean.y, 0.0), 0.0)).xyz);
}`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = rough;')
      .replace(
        '#include <lights_fragment_maps>',
        /* glsl */ `#include <lights_fragment_maps>
// The street hides about half of the sky from a wall.
radiance *= 0.5 * sheen;
if (glassy > 0.0) {
  vec3 outward = transformNormalByInverseViewMatrix(normal, viewMatrix);
  radiance = mix(radiance, mirrored(vSpot, outward, reflect(normalize(vSpot - cameraPosition), outward)) * ${MIRRORING.toFixed(2)}, glassy);
}`,
      )
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= sheen;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += windowLight;');
  };
  return material;
}
