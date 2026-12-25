import { pick } from '../src/shared/hash.ts';

export const FLOOR_M = 3.2;

export const generatedHeight = (id: string) => pick(id, 'floors', 5, 10) * FLOOR_M;

const WALLS = [0xe8d9b8, 0xdcc79c, 0xe3cfae, 0xd6b98c, 0xefe4cc, 0xcfb594, 0xd9c3b0, 0xc9b79c];
export const wallColor = (id: string) => WALLS[pick(id, 'color', 0, WALLS.length - 1)]!;
