import { MeshLambertMaterial } from 'three';

/** Vertex-colored walls with windows drawn from the `facade` attribute (bays across, floors up). */
export function createBuildingMaterial(): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 facade;\nvarying vec2 vFacade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFacade = facade;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
varying vec2 vFacade;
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
  vec2 px = fwidth(vFacade) * 0.7;
  if (vFacade.x >= 0.0) {
    vec2 cell = fract(vFacade);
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
    diffuseColor.rgb = mix(detailed, average, smoothstep(0.25, 0.7, max(px.x, px.y)));
  }
}`,
      );
  };
  return material;
}
