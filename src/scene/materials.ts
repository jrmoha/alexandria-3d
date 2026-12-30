import { MeshStandardMaterial, type MeshStandardMaterialParameters } from 'three';
import { MIRROR, NOISE, SKY } from './glsl.ts';
import { roofs } from './roofs.ts';
import { sky } from './skyLight.ts';

type Compile = MeshStandardMaterial['onBeforeCompile'];

/** Adds a change to a material's shader, after the ones it already has. `key` keeps different shaders apart. */
export function change<T extends MeshStandardMaterial>(material: T, key: string, edit: (shader: Parameters<Compile>[0]) => void): T {
  const { onBeforeCompile: earlier, customProgramCacheKey: known } = material;
  const before = Object.hasOwn(material, 'customProgramCacheKey') ? known.call(material) : '';
  material.onBeforeCompile = (shader, renderer) => {
    earlier.call(material, shader, renderer);
    edit(shader);
  };
  material.customProgramCacheKey = () => `${before}/${key}`;
  return material;
}

/**
 * A material that reacts to light, rough like stone unless told otherwise.
 * `sheen` is how much of the shine is left, from 0 to 1. Small things and dark paint stand in the shade of what is
 * around them, which the sky light doesn't know, so with all of it they would look grey.
 */
export function surfaceOf({ sheen = 0.35, ...look }: MeshStandardMaterialParameters & { sheen?: number } = {}): MeshStandardMaterial {
  return change(new MeshStandardMaterial({ roughness: 0.9, ...look }), `sheen${sheen}`, (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nfloat sheen = ${sheen.toFixed(2)};`)
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance *= sheen;')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= sheen;');
  });
}

/** Lets glass mirror the sky and the buildings around it: all of the material, or only where the `glass` attribute is 1. */
export function mirroring(material: MeshStandardMaterial, where: 'everywhere' | 'attribute'): MeshStandardMaterial {
  const some = where === 'attribute';
  return change(material, `mirror-${where}`, (shader) => {
    Object.assign(shader.uniforms, sky, roofs);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPaneAt;\n${some ? 'attribute float glass;\n' : ''}flat varying float vGlass;`)
      .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
vGlass = ${some ? 'glass' : '1.0'};
vec4 paneAt = vec4(position, 1.0);
#ifdef USE_INSTANCING
  paneAt = instanceMatrix * paneAt;
#endif
#ifdef USE_BATCHING
  paneAt = batchingMatrix * paneAt;
#endif
vPaneAt = (modelMatrix * paneAt).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPaneAt;\nflat varying float vGlass;\nvec3 tint = vec3(1.0);\n${NOISE}\n${SKY}\n${MIRROR}`)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `#include <roughnessmap_fragment>
if (vGlass > 0.5) {
  roughnessFactor = 0.12;
  sheen = 1.0;
  // Colored glass colors what it mirrors, too.
  tint = mix(vec3(1.0), diffuseColor.rgb / max(max(diffuseColor.r, diffuseColor.g), max(diffuseColor.b, 0.001)), 0.5);
  // The dark room behind the glass.
  diffuseColor.rgb *= 0.45;
}`)
      .replace('#include <lights_fragment_maps>', /* glsl */ `#include <lights_fragment_maps>
if (vGlass > 0.5) {
  vec3 outward = transformNormalByInverseViewMatrix(normal, viewMatrix);
  radiance = mirrored(vPaneAt, outward, reflect(normalize(vPaneAt - cameraPosition), outward)) * 2.4 * tint;
}`);
  });
}
