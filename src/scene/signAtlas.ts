/** Letters are drawn this many pixels to the em, on lines this high, with the baseline this far down. */
export const EM = 40;
export const LINE = 76;
export const BASELINE = 50;
export const ATLAS_WIDTH = 4096;
const GAP = 6;

export type Spot = { x: number; y: number; width: number };

/** Places names of the given widths (in em) on lines, and tells how high the picture gets. */
export function packNames(widths: ReadonlyMap<string, number>): { spots: Map<string, Spot>; height: number } {
  const spots = new Map<string, Spot>();
  let [x, y] = [0, 0];
  for (const [name, em] of widths) {
    const width = Math.min(ATLAS_WIDTH, Math.ceil(em * EM) + GAP * 2);
    if (x + width > ATLAS_WIDTH) [x, y] = [0, y + LINE];
    spots.set(name, { x, y, width });
    x += width;
  }
  return { spots, height: y + LINE };
}
