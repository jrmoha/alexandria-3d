import { pick } from '../src/shared/hash.ts';
import { heightOfFloors } from '../src/shared/storeys.ts';

export const generatedHeight = (id: string) => heightOfFloors(pick(id, 'floors', 3, 6));

const WALLS = [0xe8d9b8, 0xdcc79c, 0xe3cfae, 0xd6b98c, 0xefe4cc, 0xcfb594, 0xd9c3b0, 0xc9b79c];
export const wallColor = (id: string) => WALLS[pick(id, 'color', 0, WALLS.length - 1)]!;
