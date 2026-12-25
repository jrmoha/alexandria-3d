import { MeshLambertMaterial } from 'three';
import { NOISE } from './glsl.ts';

/** `p` is the spot on the ground in meters, and `near` fades fine detail out with distance. */
const PATTERNS = {
  asphalt: /* glsl */ `
    diffuseColor.rgb *= 0.80 + 0.36 * fxCloud(p * 0.13);
    diffuseColor.rgb *= mix(1.0, 0.86 + 0.28 * fxNoise(p * 16.0), near);
    float repair = smoothstep(0.70, 0.72, fxNoise(p * 0.11 + 31.0));
    diffuseColor.rgb *= 1.0 - 0.16 * repair;`,
  paving: /* glsl */ `
    vec2 tile = p / 0.6;
    vec2 edge = abs(fract(tile) - 0.5);
    float joint = smoothstep(0.455, 0.49, max(edge.x, edge.y));
    diffuseColor.rgb *= 0.84 + 0.26 * fxCloud(p * 0.3);
    diffuseColor.rgb *= mix(1.0, (0.90 + 0.18 * fxHash(floor(tile))) * (1.0 - 0.32 * joint), near);`,
  square: /* glsl */ `
    vec2 slab = p / 1.2;
    vec2 rim = abs(fract(slab) - 0.5);
    float check = mod(floor(slab.x) + floor(slab.y), 2.0);
    diffuseColor.rgb *= 0.88 + 0.2 * fxCloud(p * 0.25);
    diffuseColor.rgb *= mix(1.0, (0.88 + 0.16 * check) * (1.0 - 0.25 * smoothstep(0.47, 0.49, max(rim.x, rim.y))), near);`,
  dust: /* glsl */ `
    diffuseColor.rgb *= 0.76 + 0.42 * fxCloud(p * 0.17);
    diffuseColor.rgb *= mix(1.0, 0.9 + 0.2 * fxNoise(p * 9.0), near);`,
  grass: /* glsl */ `
    diffuseColor.rgb *= 0.66 + 0.58 * fxCloud(p * 0.4);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.35, 1.1, 0.7), smoothstep(0.55, 0.8, fxNoise(p * 0.2)) * 0.5);
    diffuseColor.rgb *= mix(1.0, 0.75 + 0.5 * fxNoise(p * vec2(22.0, 19.0)), near);`,
};

/** A plain color with a pattern drawn from the position on the map. */
export function groundMaterial(color: string, pattern: keyof typeof PATTERNS): MeshLambertMaterial {
  const material = new MeshLambertMaterial({ color });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
vec4 groundSpot = vec4(position, 1.0);
#ifdef USE_INSTANCING
  groundSpot = instanceMatrix * groundSpot;
#endif
vGround = (modelMatrix * groundSpot).xz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vGround;\n${NOISE}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\n{\nvec2 p = vGround;\nvec2 w = fwidth(p);\nfloat near = 1.0 - smoothstep(0.03, 0.2, max(w.x, w.y));\n${PATTERNS[pattern]}\n}`,
      );
  };
  // Same shader code would otherwise be shared between patterns.
  material.customProgramCacheKey = () => `ground-${pattern}`;
  return material;
}
