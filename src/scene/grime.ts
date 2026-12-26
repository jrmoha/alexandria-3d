import type { MeshLambertMaterial } from 'three';
import { NOISE } from './glsl.ts';

/** Adds soft dirt from the position in the world, so painted stone doesn't look like plastic. */
export function grimy<T extends MeshLambertMaterial>(material: T): T {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWhere;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
vec4 where = vec4(position, 1.0);
#ifdef USE_INSTANCING
  where = instanceMatrix * where;
#endif
vWhere = (modelMatrix * where).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWhere;\n${NOISE}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
{
  vec2 p = vec2(vWhere.x + vWhere.z, vWhere.y + 0.3 * vWhere.x);
  diffuseColor.rgb *= (0.8 + 0.34 * fxCloud(p * 0.9)) * (0.92 + 0.16 * fxNoise(p * 7.0));
}`);
  };
  material.customProgramCacheKey = () => `grime${material.map ? '-map' : ''}`;
  return material;
}
