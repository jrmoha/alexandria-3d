import { REAL_SHOPS } from './real.ts';

/** Shops you can look into. The order is the order of the drawings in atlas.ts. */
export const ROOMS = [
  'cafe', 'clothes', 'shoes', 'pharmacy', 'grocery', 'bakery', 'cases', 'office',
  'hotel', 'bank', 'books', 'cinema', 'gowns', 'food', 'bags', 'homeware',
  'bicycles',
] as const;
/** Doors and windows drawn flat, with the wall around them left open. */
export const FLAT = ['mosque', 'garage', 'barred', 'shutters'] as const;
export const SHOP_KINDS = [...ROOMS, 'closed', 'entry', ...FLAT] as const;
export type Room = (typeof ROOMS)[number];
export type Flat = (typeof FLAT)[number];
export type ShopKind = (typeof SHOP_KINDS)[number];

/** Place types in OSM, by the front that fits them best. Everything else is an office. */
const FITS: Partial<Record<ShopKind, string[]>> = {
  cafe: ['cafe', 'ice_cream'],
  food: ['fast_food', 'restaurant'],
  clothes: ['clothes', 'sports'],
  shoes: ['shoes'],
  bags: ['bag', 'leather', 'fashion_accessories'],
  pharmacy: ['pharmacy', 'perfumery', 'dentist'],
  grocery: ['convenience', 'supermarket', 'kiosk', 'alcohol'],
  bakery: ['bakery', 'pastry'],
  cases: ['mobile_phone', 'mobile_phone_accessories', 'watches', 'optician', 'electronics'],
  books: ['books', 'stationery'],
  homeware: ['houseware', 'variety_store', 'furniture'],
  bicycles: ['bicycle'],
  hotel: ['hotel'],
  bank: ['bank', 'atm'],
  cinema: ['cinema'],
};
const KIND_OF = new Map(Object.entries(FITS).flatMap(([kind, list]) => list.map((k) => [k, kind as ShopKind])));

const NO_AWNING = new Set<ShopKind>(['hotel', 'bank', 'cinema', 'office', ...FLAT]);
export const mayHaveAwning = (place: { id: string; kind: string; name: string }) =>
  REAL_SHOPS.has(place.id) ? hasCover(place.id) : !NO_AWNING.has(shopKind(place));
const hasCover = (id: string) => Boolean(REAL_SHOPS.get(id)?.awning ?? REAL_SHOPS.get(id)?.tiles);

/** Names that say a clothes shop sells dresses. */
const DRESSES = /فستان|فساتين|عروس|ازياء|أزياء|ليدي|سيدات|حريمي|bride|dress|lady|sara|rose|afrodit|princess|femin|chica|woman|women/i;

/** OSM has a weapons shop as `sports`. It gets glass cases, and nothing in them says what it sells. */
const WEAPONS = /[اأ]سلح/;

export function shopKind({ id, kind, name }: { id?: string; kind: string; name: string }): ShopKind {
  const inside = id && REAL_SHOPS.get(id)?.inside;
  if (inside) return inside;
  // The cathedral and the synagogue have their own shapes, see worshipPlace.ts.
  if (kind === 'place_of_worship') return 'mosque';
  if (kind === 'clothes' && DRESSES.test(name)) return 'gowns';
  if (kind === 'sports' && WEAPONS.test(name)) return 'cases';
  return KIND_OF.get(kind) ?? 'office';
}
