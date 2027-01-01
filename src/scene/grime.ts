import type { MeshStandardMaterial } from 'three';
import { NOISE } from './glsl.ts';
import { change } from './materials.ts';

/** Where the dirt's pattern is read. It is made for walls, and a material with floors can swap it, because there it turns into stripes. */
export const GRIME_AT = 'vec2(vWhere.x + vWhere.z, vWhere.y + 0.3 * vWhere.x)';

/** Adds soft dirt from the position in the world, so painted stone doesn't look like plastic. */
export function grimy<T extends MeshStandardMaterial>(material: T): T {
  return change(material, `grime${material.map ? '-map' : ''}`, (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWhere;')
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
vec4 where = vec4(position, 1.0);
#ifdef USE_INSTANCING
  where = instanceMatrix * where;
#endif
#ifdef USE_BATCHING
  where = batchingMatrix * where;
#endif
vWhere = (modelMatrix * where).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWhere;\n${NOISE}`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
{
  vec2 p = ${GRIME_AT};
  diffuseColor.rgb *= (0.8 + 0.34 * fxCloud(p * 0.9)) * (0.92 + 0.16 * fxNoise(p * 7.0));
}`);
  });
}
