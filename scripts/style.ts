export const FLOOR_M = 3.2;

/** FNV-1a: the same id always gives the same number. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  // Extra mixing, so ids that differ by one digit don't give similar results.
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

/** A whole number from min to max, fixed per id. */
export const pick = (id: string, salt: string, min: number, max: number) =>
  min + (hash(`${salt}/${id}`) % (max - min + 1));

export const generatedHeight = (id: string) => pick(id, 'floors', 5, 10) * FLOOR_M;

const WALLS = [0xe8d9b8, 0xdcc79c, 0xe3cfae, 0xd6b98c, 0xefe4cc, 0xcfb594, 0xd9c3b0, 0xc9b79c];
export const wallColor = (id: string) => WALLS[pick(id, 'color', 0, WALLS.length - 1)]!;
