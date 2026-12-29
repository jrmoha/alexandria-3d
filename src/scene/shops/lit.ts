import { ROOMS } from './kinds.ts';
import type { Shop } from './plan.ts';

/** Shops with a lower number than this stay dark at night. The shop material uses the same rule. */
export const DARK = 0.25;

/** Whether a shop's lights are on at night, so that it lights the ground in front of it. */
export const isLit = ({ kind, seed, upper }: Pick<Shop, 'kind' | 'seed' | 'upper'>) =>
  !upper && (ROOMS as readonly string[]).includes(kind) && (seed * 13) % 1 >= DARK;
