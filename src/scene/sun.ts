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
/** Asphalt and paving, seen together, with a good part of it in shade. */
const GROUND = new Color('#6f675c');
const MOON = new Color('#b4c2e6');

export type Sky = {
  /** From the ground toward the sun, or toward the moon at night. */
  direction: Vector3;
  intensity: number;
  color: Color;
  /** At the horizon, and the color of the haze. */
  sky: Color;
  /** Straight up. */
  zenith: Color;
  /** How strongly the sky lights the city. */
  ambient: number;
  /** What the ground throws back up. */
  ground: Color;
  /** Haze over the city lit from below by its own lamps, at night. */
  cityGlow: number;
  night: number;
  /** How much of the stars shows: none at sunset, all of them once the sky is dark. */
  stars: number;
  /** Light of the low sun that still comes over the horizon: up to 1 at sunrise in the east, down to -1 at sunset in the west. */
  glow: number;
  /** The path of light on the sea: which way it runs on the map, and how strong it is. It goes out as the sun sinks into the sea. */
  path: Vector3;
};

/** Sunrise at 6 in the east, noon high in the south, sunset at 18 in the west. */
export function skyAt(hour: number): Sky {
  const angle = ((hour - 6) / 12) * Math.PI;
  const height = Math.sin(angle);
  const up = height >= 0 ? 1 : -1;
  const direction = new Vector3(Math.cos(angle) * up, Math.abs(height) * 0.87, Math.abs(height) * 0.5).normalize();
  const glow = (hour > 12 ? -1 : 1) * smoothstep(height, -0.3, 0) * (1 - smoothstep(height, 0.02, 0.35));
  // Below the horizon the light is the moon's, on the other side of the sky.
  const path = new Vector3(direction.x * up, direction.z * up, 0).normalize().setZ(Math.abs(glow) * smoothstep(height, -0.06, 0));
  const day = smoothstep(height, 0.02, 0.35);
  const dark = 1 - smoothstep(height, -0.3, 0.02);
  const intensity = height >= 0 ? 2.6 * smoothstep(height, 0, 0.25) : 0.07 * smoothstep(-height, 0, 0.25);
  const color = height >= 0 ? LOW_SUN.clone().lerp(SUN, smoothstep(height, 0.05, 0.5)) : MOON.clone();
  const sky = DUSK.clone().lerp(DAY, day).lerp(NIGHT, dark);
  const zenith = DUSK_TOP.clone().lerp(DAY_TOP, day).lerp(NIGHT_TOP, dark);
  // Light from the sun and from the whole sky lands on it, and it sends a part back in every direction.
  const ground = color.clone().multiplyScalar((intensity * direction.y) / Math.PI).add(sky.clone().lerp(zenith, 0.5)).multiply(GROUND);
  return {
    direction,
    intensity,
    color,
    sky,
    zenith,
    ground,
    ambient: lerp(0.95, 1.5, dark),
    cityGlow: 0.29 * dark,
    night: 1 - smoothstep(height, -0.1, 0.15),
    stars: 1 - smoothstep(height, -0.45, -0.15),
    glow,
    path,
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
