import { ShaderChunk } from 'three';

/**
 * The sun has two shadow pictures: a sharp one for what is close by, and a softer one for the rest.
 * Two lights carry them, in this order, but only the first one shines.
 */
export const FAR = { half: 75, pixels: 2048, radius: 2 };
export const NEAR = { half: 40, pixels: 4096, radius: 1.2, ahead: 14 };

/** Only the near picture sees this layer. It holds shadows that are thinner than a pixel in the far one. */
export const FINE_LAYER = 1;

const FAR_EVERY = 4;
/** Which picture to draw again in a frame. Never both, so that no frame has to draw the city three times. */
export const pictureFor = (frame: number): 'near' | 'far' => (frame % FAR_EVERY === 0 ? 'far' : 'near');

const ORIGINAL = /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap\[ i \][^;]*;/;

/** Makes every material read both pictures and fade from one to the other. Runs before the first material is built. */
export function blendSunShadows(chunks: Record<'lights_fragment_begin' | 'shadowmap_pars_fragment', string> = ShaderChunk): void {
  if (chunks.shadowmap_pars_fragment.includes('blendedSunlight')) return;
  const [single] = chunks.lights_fragment_begin.match(ORIGINAL) ?? [];
  if (!single) throw new Error('three.js draws shadows in another way now. See src/scene/sunShadows.ts');
  chunks.lights_fragment_begin = chunks.lights_fragment_begin.replace(ORIGINAL, () => /* glsl */ `
#if NUM_DIR_LIGHT_SHADOWS == 2
  // The second light only carries the near picture.
  #if UNROLLED_LOOP_INDEX == 0
    if (directLight.visible && receiveShadow) directLight.color *= blendedSunlight();
  #endif
#else
  ${single}
#endif`);
  chunks.shadowmap_pars_fragment += /* glsl */ `
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS == 2
float blendedSunlight() {
  vec2 fromMiddle = abs(vDirectionalShadowCoord[1].xy - 0.5) * 2.0;
  float far = smoothstep(0.7, 0.96, max(fromMiddle.x, fromMiddle.y));
  float near = 1.0;
  float rest = 1.0;
  if (far < 1.0) near = getShadow(directionalShadowMap[1], directionalLightShadows[1].shadowMapSize, directionalLightShadows[1].shadowIntensity,
    directionalLightShadows[1].shadowBias, directionalLightShadows[1].shadowRadius, vDirectionalShadowCoord[1]);
  if (far > 0.0) rest = getShadow(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, directionalLightShadows[0].shadowIntensity,
    directionalLightShadows[0].shadowBias, directionalLightShadows[0].shadowRadius, vDirectionalShadowCoord[0]);
  return mix(near, rest, far);
}
#endif
`;
}
