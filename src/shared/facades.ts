import { z } from 'zod';
import { hash, pick } from './hash.ts';
import type { Area } from './schema.ts';

type Building = Area['buildings'][number];

const paint = z.string().regex(/^#[0-9a-f]{6}$/);

const facadeSchema = z.strictObject({
  /** Photos this was read from. They are for looking only and never go in the app. */
  photos: z.array(z.url()).min(1),
  /** Real number of floors, when they are taller or lower than usual. */
  floors: z.int().positive().optional(),
  wall: paint,
  trim: paint,
  shutter: paint,
  /** 0 is freshly painted, 1 is badly peeling. */
  wear: z.number().min(0).max(1),
  windows: z.enum(['tall', 'wide', 'none']),
  shutters: z.enum(['open', 'closed', 'mixed', 'none']),
  /** What sits above the windows, from the first upper floor up. The last one repeats. */
  heads: z.array(z.enum(['none', 'flat', 'triangle', 'arch'])).min(1),
  /** Floors whose windows have a round top. The ground floor is 0. */
  round: z.array(z.int().positive()),
  balcony: z.strictObject({
    rail: z.enum(['iron', 'stone', 'solid']),
    where: z.enum(['none', 'every', 'center', 'some', 'ends']),
    from: z.int().positive(),
    /** Floors with a stone lattice instead of the usual rail. */
    lattice: z.array(z.int().positive()).optional(),
  }),
  roof: z.enum(['plain', 'cornice', 'balusters', 'crests', 'scrolls', 'pediment']),
  ground: z.enum(['shops', 'windows', 'columns']),
  /** Bands in the trim color across the first floor. */
  stripes: z.boolean().optional(),
  /** Upright bands in the trim color between the windows, over a brick wall. */
  ribs: z.boolean().optional(),
  /** Meters from one window to the next, when it is not the usual 3.4. */
  bay: z.number().positive().optional(),
  /** Corners to round off, by radius in meters. */
  corner: z.number().positive().optional(),
});

/** data/facades.json: what free photos show about a building, by its id. */
export const facadesSchema = z.strictObject({ facades: z.record(z.string(), facadeSchema) });
export type Facades = z.infer<typeof facadesSchema>['facades'];
export type Facade = Omit<z.infer<typeof facadeSchema>, 'photos'> & { source: 'photo' | 'typical' };

type Look = Pick<Facade, 'windows' | 'shutters' | 'heads' | 'round' | 'balcony' | 'roof'>;

/** Fronts seen again and again in the photos of the center. */
const OLD: Look[] = [
  { windows: 'tall', shutters: 'mixed', heads: ['arch', 'flat'], round: [], balcony: { rail: 'iron', where: 'center', from: 1 }, roof: 'cornice' },
  { windows: 'tall', shutters: 'closed', heads: ['triangle', 'flat'], round: [], balcony: { rail: 'iron', where: 'some', from: 1 }, roof: 'cornice' },
  { windows: 'tall', shutters: 'open', heads: ['flat'], round: [], balcony: { rail: 'iron', where: 'every', from: 2 }, roof: 'balusters' },
  { windows: 'tall', shutters: 'mixed', heads: ['none'], round: [1, 2], balcony: { rail: 'stone', where: 'center', from: 1 }, roof: 'cornice' },
  { windows: 'tall', shutters: 'closed', heads: ['flat', 'none'], round: [], balcony: { rail: 'iron', where: 'center', from: 1 }, roof: 'scrolls' },
  { windows: 'tall', shutters: 'mixed', heads: ['none'], round: [], balcony: { rail: 'iron', where: 'every', from: 1 }, roof: 'plain' },
  { windows: 'tall', shutters: 'open', heads: ['triangle', 'arch', 'flat'], round: [], balcony: { rail: 'stone', where: 'some', from: 1 }, roof: 'balusters' },
  { windows: 'tall', shutters: 'closed', heads: ['none'], round: [], balcony: { rail: 'solid', where: 'center', from: 1 }, roof: 'plain' },
  { windows: 'wide', shutters: 'none', heads: ['none'], round: [], balcony: { rail: 'solid', where: 'center', from: 1 }, roof: 'plain' },
];
const NEW: Look[] = [
  { windows: 'wide', shutters: 'none', heads: ['none'], round: [], balcony: { rail: 'solid', where: 'some', from: 1 }, roof: 'plain' },
  { windows: 'wide', shutters: 'mixed', heads: ['none'], round: [], balcony: { rail: 'solid', where: 'center', from: 1 }, roof: 'plain' },
  { windows: 'wide', shutters: 'none', heads: ['none'], round: [], balcony: { rail: 'iron', where: 'every', from: 1 }, roof: 'plain' },
  { windows: 'tall', shutters: 'mixed', heads: ['none'], round: [], balcony: { rail: 'solid', where: 'some', from: 1 }, roof: 'plain' },
];
const SHUTTERS = ['#2e6b58', '#1f7a6b', '#3f4644', '#5a4632', '#4b5b60', '#365a3c', '#b9b3a4', '#466f86', '#6b3a2a'];
/** Painted fronts between the many sand-colored ones. */
const PAINTS = ['#d9d6cc', '#c9a08c', '#c7b27a', '#b9bfb4', '#aab6b8', '#d8b7a4', '#b8a99a', '#e4dcc8', '#c08f6a', '#a9a596'];
const NEWER_FROM = 7 * 4;

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
export const toNumber = (text: string) => Number.parseInt(text.slice(1), 16);
export const shade = (color: number, by: number) =>
  [16, 8, 0].reduce((sum, bit) => sum + (Math.min(255, Math.round(((color >> bit) & 255) * by)) << bit), 0);

/** The front of a building: read from photos, or a typical one for its height. */
export function facadeOf(building: Building, facades: Facades): Facade {
  const known = facades[building.id];
  if (known) {
    const { photos: _, ...facade } = known;
    return { ...facade, source: 'photo' };
  }
  const { id } = building;
  const looks = building.height >= NEWER_FROM ? NEW : OLD;
  const wall = pick(id, 'painted', 0, 99) < 45 ? toNumber(PAINTS[pick(id, 'paint', 0, PAINTS.length - 1)]!) : building.color;
  return {
    source: 'typical',
    ...looks[hash(`look/${id}`) % looks.length]!,
    wall: hex(wall),
    trim: hex(shade(wall, pick(id, 'trim', 0, 1) ? 1.1 : 0.9)),
    shutter: SHUTTERS[pick(id, 'shutter', 0, SHUTTERS.length - 1)]!,
    wear: pick(id, 'wear', 25, 90) / 100,
    ground: 'shops',
  };
}
