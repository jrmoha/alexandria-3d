import { type Facade, shade, toNumber } from '../../shared/facades.ts';
import { pick } from '../../shared/hash.ts';
import { balconySpans, bayCount, windowOf } from './layout.ts';
import type { Balcony, Head, StreetFront } from './street.ts';

/** Colors of house doors and roller doors. The first three roller doors are from the photos in docs/reference/kit.md. */
const DOORS = [0x5a3f2e, 0x2f463c, 0x6a5238, 0x37444d, 0x73543c, 0x4c5a45, 0x503530, 0x5c5b52];
const ROLLERS = [0x303641, 0x605d58, 0x8c8274, 0x5f7f86, 0x4f6f5c, 0x7f8a8f, 0x6f5f4a, 0x9a9c98];
const SHUTTERS = [0x565b5e, 0x2f3f40, 0x648889, 0x5a4632, 0x365a3c, 0x8b8a7c, 0x2e6b58];
/** How worn a house is where no photo shows it. Neighbors get different numbers. */
const WORN = [0.62, 0.95, 0.25, 0.7, 0.4];

/** No two houses on a street share one: every round through the list is a little lighter, up to eight times. */
const colorOf = (list: readonly number[], n: number) => shade(list[n % list.length]!, 0.86 + 0.08 * (Math.floor(n / list.length) % 8));

/** Balconies of a wall as the map has them, with the kit's piece for each. Solid ones, small iron ones at a window, and ones around a whole house have none. */
function balconiesOf({ balcony, bay: apart, source }: Facade, windows: number, length: number): Balcony[] {
  const bays = bayCount(length, apart);
  const bay = length / Math.max(1, bays);
  const { rail, where } = balcony;
  const stone = rail === 'stone';
  // The kit's curved ones are Dar Al Maaref's. Other houses with photos have straight ones at their windows.
  const curved = stone && source === 'typical';
  return balconySpans(where, bays, length).map(([first, count]): Balcony => {
    if (rail === 'solid' || where === 'ends' || balcony.lattice || (where === 'every' && !curved)) return { kind: 'own', first, count, width: where === 'ends' ? length + 0.1 : where === 'every' ? windows * bay + 0.5 : count * bay - 0.6 };
    if (where === 'every') return { kind: 'stone-balcony/curved', first, count, width: 1.7 };
    // One window gets one piece, so that no railing runs across its middle.
    const width = Math.min(count * bay - 0.6, count > 1 ? Infinity : 3.2);
    return { kind: stone ? 'stone-balcony/straight' : count > 2 ? 'iron-balcony/long' : count > 1 ? 'iron-balcony/short' : 'iron-balcony/single', first, count, width };
  }).filter((b) => b.width > 0.8);
}

/** Buildings that our notes describe as one: Omar Effendi. They share a roof edge. */
const ONE_BUILDING: ReadonlySet<string> = new Set(['way/263558576', 'way/263558577']);

/** A front for the kit, from what the map knows or makes up about a house. `n` numbers the houses, so that neighbors differ. */
export function frontByRule(id: string, facade: Facade, length: number, n: number): StreetFront {
  const heads = facade.heads.map((head: Head) => ({ single: head, block: head }));
  const guessed = facade.source === 'typical';
  const usual = toNumber(facade.shutter);
  return {
    balconies: balconiesOf(facade, windowOf(facade).half * 2, length),
    from: facade.balcony.from,
    heads,
    cornice: facade.roof === 'cornice' ? (n % 2 && !ONE_BUILDING.has(id) ? 'blocks' : 'plain') : null,
    // Tenants change their shutters. Where a photo shows them, they stay.
    shutters: guessed ? [0, 1].map((k) => SHUTTERS[(pick(id, 'tenants', 0, SHUTTERS.length - 1) + k * 3) % SHUTTERS.length]!).filter((c) => c !== usual) : [],
    pillars: [],
    door: colorOf(DOORS, n),
    roller: colorOf(ROLLERS, n),
    cooled: guessed ? pick(id, 'cooled', 8, 30) : 12,
    wet: guessed ? WORN[n % WORN.length]! / facade.wear : 1,
    // Cables pass in front of the window heads.
    proud: facade.ribs ? 0.13 : 0.1,
    fromWall: true,
  };
}
