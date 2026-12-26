import { inRing, type Pt } from '../../shared/geometry.ts';
import { hash, pick } from '../../shared/hash.ts';
import type { Area } from '../../shared/schema.ts';
import type { Dressed } from '../geometry/buildings.ts';
import { floorsOf } from '../kit/front.ts';
import { bayCount, SHOP } from '../kit/layout.ts';
import { type Label, signColors } from '../labels.ts';
import { wallsOf } from '../walls.ts';

/** What a shop window shows. The order is the order of the drawings in atlas.ts. */
export const SHOP_KINDS = ['cafe', 'clothes', 'shoes', 'pharmacy', 'grocery', 'bakery', 'cases', 'office', 'closed', 'entry'] as const;
export type ShopKind = (typeof SHOP_KINDS)[number];

/** Shop types in OSM, by the window that fits them best. */
const SELLS: Record<Exclude<ShopKind, 'closed' | 'entry'>, string[]> = {
  cafe: ['cafe', 'fast_food', 'restaurant', 'ice_cream'],
  clothes: ['clothes', 'sports', 'fashion_accessories', 'variety_store'],
  shoes: ['shoes', 'bag', 'leather'],
  pharmacy: ['pharmacy', 'perfumery', 'dentist'],
  grocery: ['convenience', 'supermarket', 'kiosk', 'alcohol', 'houseware', 'books', 'stationery'],
  bakery: ['bakery', 'pastry'],
  cases: ['mobile_phone', 'mobile_phone_accessories', 'watches', 'optician', 'electronics'],
  office: [],
};
const KIND_OF = new Map(Object.entries(SELLS).flatMap(([kind, list]) => list.map((k) => [k, kind as ShopKind])));
export const shopKind = (osmKind: string): ShopKind => KIND_OF.get(osmKind) ?? 'office';

/** Made-up shops, for openings without a name in OSM. Many have their metal door down. */
const UNNAMED: ShopKind[] = ['closed', 'closed', 'closed', 'closed', 'clothes', 'clothes', 'shoes', 'cafe', 'grocery', 'cases', 'bakery'];
const PAINT = ['#24402f', '#4a2c18', '#2d4a57', '#6b5d44', '#3a2a22', '#8a8d8c', '#1f2325', '#5c2220'];
const DOORS = ['#8b9296', '#7f8a8f', '#5f7f86', '#4f6f5c', '#8a7a62', '#6f7478', '#9a9c98'];

export type Shop = {
  kind: ShopKind;
  /** The middle of the opening's lower edge, on the wall. */
  at: [x: number, y: number, z: number];
  size: [across: number, up: number];
  turn: number;
  color: string;
  /** 0 to 1, for small differences between shops of one kind. */
  seed: number;
};

/** One shop window for every ground floor opening with open air in front of it. */
export function shopWindows(dressed: readonly Dressed[], signs: readonly Label[], places: Area['places']): Shop[] {
  const kinds = new Map(places.map((p) => [p.id, p.kind]));
  const boards = signs.filter((s) => s.kind === 'shop');
  const rings = dressed.map((d) => d.building.outer);
  return dressed.filter((d) => d.facade.ground === 'shops').flatMap(({ building, facade }) => {
    const { each } = floorsOf(building, facade);
    const front = wallsOf(building, []).flatMap(({ a, dir, normal, length, turn, seed }) => {
      const bays = bayCount(length);
      const bay = length / Math.max(1, bays);
      return Array.from({ length: bays }, (_, i) => i).flatMap((i): { shop: Shop; named: boolean }[] => {
        const s = (i + 0.5) * bay;
        const spot = (out: number): Pt => [a[0] + dir[0] * s + normal[0] * out, a[1] + dir[1] * s + normal[1] * out];
        if (rings.some((r) => inRing(spot(0.6), r))) return [];
        const [x, z] = spot(0);
        const sign = boards.find((l) => {
          const [dx, dz] = [l.at[0] - x, l.at[2] - z];
          return Math.abs(dx * normal[0] + dz * normal[1]) < 0.3 && Math.abs(dx * dir[0] + dz * dir[1]) < l.maxWidth / 2 && Math.abs(l.turn - turn) < 0.01;
        });
        const key = sign?.id ?? `${building.id}/${seed}/${i}`;
        const kind = sign ? shopKind(kinds.get(sign.id) ?? '') : UNNAMED[hash(`shop/${key}`) % UNNAMED.length]!;
        const paint = kind === 'closed' ? DOORS : PAINT;
        return [{ named: Boolean(sign), shop: {
          kind, at: [x, 0, z], size: [bay * SHOP.half * 2, each * SHOP.high], turn, seed: (hash(`seed/${key}`) % 997) / 997,
          color: sign ? signColors(sign.id)[0] : paint[pick(key, 'shop-paint', 0, paint.length - 1)]!,
        } }];
      });
    });
    // One opening without a board is the way up to the flats, on the wall with the most openings.
    const wide = new Map<number, number>();
    for (const { shop } of front) wide.set(shop.turn, (wide.get(shop.turn) ?? 0) + 1);
    const free = front.flatMap(({ shop, named }, i) => (named ? [] : [{ i, turn: shop.turn }])).toSorted((s, t) => wide.get(t.turn)! - wide.get(s.turn)!);
    const same = free.filter((s) => s.turn === free[0]?.turn);
    const door = same[Math.floor(same.length / 2)]?.i;
    return front.map(({ shop }, i): Shop => (i === door ? { ...shop, kind: 'entry', color: facade.wall } : shop));
  });
}
