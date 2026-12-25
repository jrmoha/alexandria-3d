import type { Pt } from '../shared/geometry.ts';

export const EYE_HEIGHT = 1.7;
export const WALK = 3.5;
export const RUN = 7;

const FORWARD = ['KeyW', 'ArrowUp'];
const BACK = ['KeyS', 'ArrowDown'];
const LEFT = ['KeyA', 'ArrowLeft'];
const RIGHT = ['KeyD', 'ArrowRight'];
const FAST = ['ShiftLeft', 'ShiftRight'];
export const MOVE_KEYS: ReadonlySet<string> = new Set([FORWARD, BACK, LEFT, RIGHT, FAST].flat());

/** Speed over the ground in m/s. `yaw` is the camera's turn around y, where 0 looks north. */
export function velocity(keys: ReadonlySet<string>, yaw: number): Pt {
  const held = (codes: string[]) => (codes.some((c) => keys.has(c)) ? 1 : 0);
  const ahead = held(FORWARD) - held(BACK);
  const right = held(RIGHT) - held(LEFT);
  const length = Math.hypot(ahead, right);
  if (!length) return [0, 0];
  const speed = (held(FAST) ? RUN : WALK) / length;
  return [
    (right * Math.cos(yaw) - ahead * Math.sin(yaw)) * speed,
    (-right * Math.sin(yaw) - ahead * Math.cos(yaw)) * speed,
  ];
}
