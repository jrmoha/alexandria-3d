/** The old buildings here have tall ceilings. From 8 floors up they are newer, with lower ones. */
const TALL = 4;
const LOW = 3.6;
const NEWER_FROM = 8;

export const heightOfFloors = (floors: number) => floors * (floors >= NEWER_FROM ? LOW : TALL);

/** How many floors a building of this height has, and how high each one is. */
export function storeys(height: number): { floors: number; each: number } {
  const usual = height < NEWER_FROM * LOW - 0.01 ? TALL : LOW;
  const floors = Math.max(1, Math.round(height / usual));
  return { floors, each: height / floors };
}
