import { CustomBlending, OneFactor, OneMinusDstColorFactor, ZeroFactor } from 'three';

/**
 * How drawn light lands on the ground. The brighter the ground already is, the less is added, so lights that
 * meet can't burn it out. The canvas is see-through, so its alpha stays as it is.
 */
export const SOFT_LIGHT = {
  blending: CustomBlending,
  blendSrc: OneMinusDstColorFactor,
  blendDst: OneFactor,
  blendSrcAlpha: ZeroFactor,
  blendDstAlpha: OneFactor,
} as const;
