import { Color, MathUtils, Vector3 } from 'three';

const { smoothstep, lerp } = MathUtils;
const DAY = new Color('#bfe3f2');
const DUSK = new Color('#eda678');
const NIGHT = new Color('#0d1631');
const DAY_TOP = new Color('#3f8fce');
const DUSK_TOP = new Color('#5d6396');
const NIGHT_TOP = new Color('#050a1d');
const SUN = new Color('#fff1d6');
const LOW_SUN = new Color('#ff9d57');
const MOON = new Color('#9db8ff');

export type Sky = {
  /** From the ground toward the sun, or toward the moon at night. */
  direction: Vector3;
  intensity: number;
  color: Color;
  /** At the horizon, and the color of the haze. */
  sky: Color;
  /** Straight up. */
  zenith: Color;
  ambient: number;
  night: number;
};

/** Sunrise at 6 in the east, noon high in the south, sunset at 18 in the west. */
export function skyAt(hour: number): Sky {
  const angle = ((hour - 6) / 12) * Math.PI;
  const height = Math.sin(angle);
  const up = height >= 0 ? 1 : -1;
  const direction = new Vector3(Math.cos(angle) * up, Math.abs(height) * 0.87, Math.abs(height) * 0.5).normalize();
  const day = smoothstep(height, 0.02, 0.35);
  const dark = 1 - smoothstep(height, -0.3, 0.02);
  return {
    direction,
    intensity: height >= 0 ? 2.6 * smoothstep(height, 0, 0.25) : 0.45 * smoothstep(-height, 0, 0.25),
    color: height >= 0 ? LOW_SUN.clone().lerp(SUN, smoothstep(height, 0.05, 0.5)) : MOON.clone(),
    sky: DUSK.clone().lerp(DAY, day).lerp(NIGHT, dark),
    zenith: DUSK_TOP.clone().lerp(DAY_TOP, day).lerp(NIGHT_TOP, dark),
    ambient: lerp(lerp(0.9, 1.5, day), 0.4, dark),
    night: 1 - smoothstep(height, -0.1, 0.15),
  };
}

/** Moves a point to the nearest whole shadow pixel, seen from the light. This stops shadow edges from crawling. */
export function snapToShadowPixel(center: Vector3, direction: Vector3, pixel: number): Vector3 {
  const helper = Math.abs(direction.y) > 0.99 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0);
  const right = helper.cross(direction).normalize();
  const up = direction.clone().cross(right);
  const snap = (axis: Vector3) => Math.round(center.dot(axis) / pixel) * pixel;
  return new Vector3()
    .addScaledVector(right, snap(right))
    .addScaledVector(up, snap(up))
    .addScaledVector(direction, center.dot(direction));
}
