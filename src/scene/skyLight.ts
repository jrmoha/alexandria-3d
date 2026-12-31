import { Color, Vector3 } from 'three';
import { night } from './night.ts';

/** Where the haze starts and where it hides everything, in meters from the camera. */
export const HAZE = { from: 200, to: 1000 } as const;

/** Sky values shared by the sky dome, the light, glass and the water. Lighting.tsx updates them when the clock changes. */
export const skyLight = {
  uHorizon: { value: new Color() },
  uZenith: { value: new Color() },
  uSunColor: { value: new Color() },
  uSunDir: { value: new Vector3(0, 1, 0) },
  /** 0 when the sun or moon sits on the horizon, 1 when it is up. */
  uSunUp: { value: 1 },
  /** 0 while the sky is bright, 1 when all stars show. */
  uStars: { value: 0 },
  /** The low sun's light over the horizon, see `glow` in sun.ts. */
  uGlow: { value: 0 },
  /** See `path` in sun.ts. */
  uPath: { value: new Vector3() },
};
/** Seconds since the start, for clouds and waves. */
export const seconds = { value: 0 };
/** Every uniform that SKY in glsl.ts needs. */
export const sky = { ...skyLight, uNight: night, uTime: seconds };
