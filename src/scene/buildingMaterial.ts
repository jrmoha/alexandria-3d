import { MeshLambertMaterial } from 'three';
import { night } from './night.ts';

/** Vertex-colored walls with windows drawn from the `facade` attribute (bays across, floors up, wall number). */
export function createBuildingMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = night;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 facade;\nvarying vec3 vFacade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFacade = facade;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
varying vec3 vFacade;
uniform float uNight;
vec3 windowLight = vec3(0.0);
// 1 inside the box, 0 outside, with edges softened to one pixel.
float facadeBox(vec2 p, vec2 lo, vec2 hi, vec2 px) {
  vec2 a = smoothstep(lo - px, lo + px, p) * (1.0 - smoothstep(hi - px, hi + px, p));
  return a.x * a.y;
}`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
{
  vec2 px = fwidth(vFacade.xy) * 0.7;
  if (vFacade.x >= 0.0) {
    vec2 cell = fract(vFacade.xy);
    float ground = 1.0 - step(1.0, vFacade.y);
    vec2 lo = mix(vec2(0.32, 0.26), vec2(0.12, 0.0), ground);
    vec2 hi = mix(vec2(0.68, 0.80), vec2(0.88, 0.78), ground);
    float frame = facadeBox(cell, lo - vec2(0.05, 0.04), hi + vec2(0.05, 0.04), px);
    float glass = facadeBox(cell, lo, hi, px);
    float ledge = (1.0 - smoothstep(0.05, 0.05 + px.y * 2.0, cell.y)) * (1.0 - ground);
    vec3 wall = diffuseColor.rgb;
    vec3 pane = mix(vec3(0.075, 0.12, 0.15), vec3(0.10, 0.085, 0.07), ground);
    vec3 detailed = mix(wall, wall * 1.18, max(frame, ledge));
    detailed = mix(detailed, pane, glass);
    // Far away a window is smaller than a pixel. Blend to the average to avoid shimmer.
    vec3 average = mix(wall, pane, (hi.x - lo.x) * (hi.y - lo.y));
    float far = smoothstep(0.25, 0.7, max(px.x, px.y));
    diffuseColor.rgb = mix(detailed, average, far);

    // Some windows are lit at night. Shops on the ground floor are lit more often.
    vec3 id = vec3(floor(vFacade.xy), floor(vFacade.z + 0.5));
    float dice = fract(sin(dot(id, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    float share = mix(0.38, 0.6, ground);
    float lit = step(dice, share);
    vec3 warm = mix(vec3(1.0, 0.5, 0.16), vec3(1.0, 0.7, 0.34), fract(dice * 17.0));
    float shine = mix(glass * lit, share * (hi.x - lo.x) * (hi.y - lo.y), far);
    windowLight = warm * shine * uNight * 0.75;
  }
}`,
      )
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += windowLight;');
  };
  return material;
}
