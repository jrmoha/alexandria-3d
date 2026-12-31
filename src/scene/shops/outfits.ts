import type { Shop } from './plan.ts';

/** Colors of the clothes in shop windows. A shop starts somewhere in this list, given by its `look`. */
export const CLOTHS = ['#2f4a6d', '#8d2733', '#d9d3c5', '#3d5a45', '#c2954a', '#51344f', '#8fa9bf', '#a8532f', '#23262c', '#c9a3a6', '#5f6f42', '#e6dfd0'] as const;
export const GOWNS = ['#7fa3a8', '#b23a48', '#d9c39a', '#5c4a73', '#e8dfe0', '#2f5a4c', '#c98a9a', '#27354f', '#b98a3c', '#8d7fb0', '#6d1f33', '#a9c0a4'] as const;
/** Trousers and skirts. */
export const BOTTOMS = ['#2b3547', '#3b342c', '#8a7a62', '#1f2124', '#5a6470'] as const;
/** How many figures one drawing of atlas.ts has, side by side. Each wears something of another shape. */
export const FIGURES = 3;
/** One drawing covers about this many meters, so wide shops show it more than once. */
export const DRAWN = 2.7;

type Outfit = { shape: number; top: number; bottom: number };
/** What the figure at place `i` wears, from the left. The shader in material.ts uses the same rule. */
export const outfitAt = (look: number, i: number): Outfit => ({ shape: (i + look) % FIGURES, top: (look + i * 5) % CLOTHS.length, bottom: (i + look) % BOTTOMS.length });

export const wears = ({ kind }: Pick<Shop, 'kind'>): boolean => kind === 'clothes' || kind === 'gowns';

/** Everything that is shown in a shop's window, in words, so that windows can be compared. */
export function outfits({ kind, size, look }: Pick<Shop, 'kind' | 'size' | 'look'>): string[] {
  if (!wears({ kind })) return [];
  const count = Math.max(1, Math.floor(size[0] / DRAWN + 0.5)) * FIGURES;
  return Array.from({ length: count }, (_, i) => {
    const { shape, top, bottom } = outfitAt(look, i);
    // A dress has no lower half.
    return kind === 'gowns' ? `gown ${shape} ${top}` : shape === 1 ? `dress ${top}` : `${shape} ${top} ${bottom}`;
  });
}

/** As far as a house door between two shops, in meters. */
const DOOR_BETWEEN = 4.5;
/** Whether you see both windows at once: side by side, with a door between them, around a corner, or one above the other. */
export const besides = (a: Shop, b: Shop): boolean =>
  Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) < (a.size[0] + b.size[0]) / 2 + DOOR_BETWEEN && Math.abs(a.at[1] - b.at[1]) < 6;

/** Gives every shop with clothes a look of its own, so that windows beside each other share as little as possible. */
export function dressWindows(shops: Shop[]): void {
  const done: Shop[] = [];
  for (const shop of shops.filter(wears)) {
    const seen = new Set(done.filter((d) => besides(d, shop)).flatMap(outfits));
    const first = Math.floor(shop.seed * CLOTHS.length);
    const looks = CLOTHS.map((_, i) => (first + i) % CLOTHS.length);
    const same = (look: number) => outfits({ ...shop, look }).filter((o) => seen.has(o)).length;
    shop.look = looks.reduce((best, look) => (same(look) < same(best) ? look : best));
    done.push(shop);
  }
}
