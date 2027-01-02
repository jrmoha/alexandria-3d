import { SHELVES } from './atlas.ts';
import { ROOMS } from './kinds.ts';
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

const LOOKS = CLOTHS.length;
/** Walls without shelves that look different the other way around. The rest are the same on both sides. */
const SIDED: readonly string[] = ['cafe', 'food', 'office'];
/**
 * What you can tell apart on the back wall of a shop without figures, in words. The shader in material.ts uses the same rule: shelves have an
 * order of their own in every look, and other walls one of four paints. The cinema's red curtain is always the same.
 */
export const stock = ({ kind, look, wall }: Pick<Shop, 'kind' | 'look' | 'wall'>): string =>
  kind in SHELVES ? `${kind} ${look}` : kind === 'cinema' ? kind : `${kind} ${Math.floor(wall / 2) % 4} ${SIDED.includes(kind) ? look % 2 : ''}`;
/** The shoes or bags on the stands behind the glass: which way around, and how dark their leather is. */
export const onStands = ({ kind, look }: Pick<Shop, 'kind' | 'look'>): string | null => (kind === 'shoes' || kind === 'bags' ? `${kind} ${look % 2} ${look % 3}` : null);

/** The colors on the back wall: the dye of the clothes on the racks, or the paint. The shader uses the same rule. */
export const backWall = ({ kind, wall }: Pick<Shop, 'kind' | 'wall'>): number => (wears({ kind }) ? Math.floor(wall / 3) % 3 : Math.floor(wall / 2) % 4);

/**
 * Gives every shop a look of its own, so that windows beside each other share as little as possible. The upper floor of a shop
 * shows other things on a wall of the same colors, or it would look like a shop of its own.
 */
export function dressWindows(shops: Shop[]): void {
  // It comes right after its lower floor.
  const below = new Map(shops.flatMap((s, i) => (s.upper && !s.part ? [[s, shops[i - 1]!] as const] : [])));
  const give = (shop: Shop, look: number): Shop => ({ ...shop, look, wall: below.get(shop)?.wall ?? look });
  const inside = shops.filter((s) => (ROOMS as readonly string[]).includes(s.kind) && !wears(s) && !s.part);
  for (const [i, shop] of inside.entries()) {
    const near = inside.slice(0, i).filter((d) => d.kind === shop.kind && besides(d, shop));
    const first = Math.floor(shop.seed * LOOKS);
    const looks = CLOTHS.map((_, k) => (first + k) % LOOKS);
    const same = (look: number) => near.reduce((sum, d) => sum
      + (stock(d) === stock(give(shop, look)) ? 10 : 0) + (onStands(d) && onStands(d) === onStands(give(shop, look)) ? 1 : 0), 0);
    Object.assign(shop, give(shop, looks.reduce((best, look) => (same(look) < same(best) ? look : best))));
  }
  const done: Shop[] = [];
  for (const shop of shops.filter((s) => wears(s) && !s.part)) {
    const seen = new Set(done.filter((d) => besides(d, shop)).flatMap(outfits));
    const first = Math.floor(shop.seed * CLOTHS.length);
    const looks = CLOTHS.map((_, i) => (first + i) % CLOTHS.length);
    const same = (look: number) => outfits({ ...shop, look }).filter((o) => seen.has(o)).length;
    Object.assign(shop, give(shop, looks.reduce((best, look) => (same(look) < same(best) ? look : best))));
    done.push(shop);
  }
  for (const [i, shop] of shops.entries()) if (shop.part) Object.assign(shop, { look: shops[i - 1]!.look, wall: shops[i - 1]!.wall });
}
