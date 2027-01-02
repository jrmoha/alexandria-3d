import { z } from 'zod';
import type { Pt } from '../src/shared/geometry.ts';
import { project } from '../src/shared/projection.ts';
import type { Area } from '../src/shared/schema.ts';

type Place = Area['places'][number];

/** Made by scripts/overture.sql. */
export const overtureSchema = z.array(z.strictObject({
  id: z.string(), name: z.string(), kind: z.string().nullable(), detail: z.string().nullable(), confidence: z.number(),
  status: z.string().nullable(), source: z.string(), license: z.string(), at: z.tuple([z.number(), z.number()]),
}));
export type Overture = z.infer<typeof overtureSchema>;

/** Overture is at least this sure that the place exists. */
const SURE = 0.7;
/** Less sure in Overture, but a street photo shows the shop and Mostafa agreed on 2027-01-02. */
const CONFIRMED = new Set(['50a76657-4ae5-405e-81bf-e196497db388']);
/** The same name this close is the same shop. Overture is often this far off. */
const SAME = 150;
/** This many places on exactly one spot means that nobody knew the real one. */
const PILE = 3;
/** Overture often has one shop twice under the same name, even farther apart. */
const TWICE = 400;
const LONGEST = 26;

/** The types we take, all found at street level, as OSM calls them. Clinics, offices, schools, bars and the like stay out. */
const KINDS: Record<string, string> = Object.fromEntries(Object.entries({
  cafe: 'cafe coffee_shop smoothie_juice_bar cafeteria',
  ice_cream: 'ice_cream_shop gelato_shop',
  pastry: 'dessert_shop chocolatier',
  bakery: 'bakery',
  fast_food: 'fast_food_restaurant falafel_restaurant burger_restaurant',
  restaurant: 'restaurant italian_restaurant pizza_restaurant sushi_restaurant asian_restaurant syrian_restaurant middle_eastern_restaurant egyptian_restaurant spanish_restaurant diner gastropub',
  hotel: 'hotel hostel',
  bank: 'bank bank_or_credit_union',
  clothes: 'clothing_store womens_clothing_store mens_clothing_store childrens_clothing_store sportswear_store',
  sports: 'sporting_goods_store',
  shoes: 'shoe_store',
  optician: 'eyewear_store',
  watches: 'jewelry_store',
  mobile_phone: 'mobile_phone_store',
  electronics: 'electronics_store computer_store',
  furniture: 'furniture_store',
  houseware: 'home_goods_store home_decor_store antique_store',
  books: 'bookstore',
  pharmacy: 'pharmacy',
  perfumery: 'beauty_supply_store',
  supermarket: 'grocery_store',
  bicycle: 'bike_store',
}).flatMap(([kind, list]) => list.split(' ').map((detail) => [detail, kind])));

/** Read by hand and left out: names that no rule can match, and places that are clearly wrong. */
const LEFT_OUT = new Map([
  ['KFC', 'OSM has it as دجاج كنتاكي'],
  ['Crillon Hotel', 'OSM has it as فندق كريون'],
  ['Triomphe Hotel', 'OSM has it as فندق النصر, and its name is already on the building'],
  ['مقهي البن البرازيلي', 'OSM has it as Brazilian Coffee Stores'],
  ['كافيه بن البرازيلي', 'the same again'],
  ['Athineos', 'OSM has it as أتينتوس'],
  ['اتينيوس', 'the same again'],
  ['Lineapelle.footwear', 'OSM has it as Linea Pelle'],
  ['Azmi', 'OSM has it as عزمى'],
  ['تاى هاوس', 'OSM has it as Tie House'],
  ['National Coffee Stores', 'the English name of مطاحن البن الأهلية, which is on the same spot'],
  ['Lail Caffe and Restaurant', 'OSM has it as ليل'],
  ['Steigenberger Cecil Hotel', 'more than 300 m from the real one, which the map has'],
  ['Le Jardin at Sofitel Alexandria', "an old name of the Cecil's café"],
  ['نادي وفندق محطة الرمل للقوات المسلحة', 'a club of the armed forces, not a shop'],
]);
const EAT = new Set(['cafe', 'restaurant', 'fast_food', 'ice_cream', 'pastry', 'bakery']);

/** Words that say what a shop is or where, not which one. */
const COMMON = new Set(`restaurant restaurants cafe coffee cafeteria store stores shop shops hotel hostel pharmacy bank banque bakery patisserie pizza pizzeria furniture
 accessories mobile home for and the of bar branch franchise station raml alexandria alex egypt horreya street group company official
 مطعم مطاعم كافيه كافيتريا قهوه مقهي محل محلات فندق صيدليه صيدليات بنك حلواني حلويات مخبز فرع محطه الرمل اسكندريه الاسكندريه شارع ميدان سعد زغلول للاحذيه للملابس
 نظارات للساعات للمفروشات شركه البن بن كبده دجاج ستور موبايل`.split(/\s+/));
const LETTERS: Record<string, string> = {
  ب: 'b', پ: 'b', ت: 't', ث: 's', ج: 'g', ح: 'h', خ: 'k', د: 'd', ذ: 's', ر: 'r', ز: 's', س: 's', ش: 's', ص: 's', ض: 'd', ط: 't', ظ: 's',
  غ: 'g', ف: 'f', ڤ: 'f', ق: 'k', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h',
};
const plain = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f\u064b-\u0655\u0640]/g, '')
  .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');

/** The consonants of each telling word, the same for Arabic and Latin letters: فيروز and Fayrouz are both "frz". */
export function soundsOf(name: string): string[] {
  return plain(name).split(/[^a-z\u0621-\u064a\u067e\u06a4]+/).filter((w) => w.length > 1 && !COMMON.has(w)).map((w) =>
    [...(/[a-z]/.test(w)
      ? w.replace(/ph/g, 'f').replace(/kh/g, 'k').replace(/sh|ch|z/g, 's').replace(/th/g, 't').replace(/gh/g, 'g').replace(/c(?=[eiy])/g, 's').replace(/[cq]/g, 'k')
        .replace(/x/g, 'ks').replace(/p/g, 'b').replace(/v/g, 'f').replace(/j/g, 'g').replace(/[aeiouwy]/g, '')
      : w.replace(/^ال(?=..)/, '').replace(/ه$/, ''))].map((c) => LETTERS[c] ?? (/[a-z]/.test(c) ? c : '')).join('').replace(/(.)\1+/g, '$1'));
}

/** Whether two words differ by at most one letter, added, missing or changed. */
export function oneOff(a: string, b: string): boolean {
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (long.length - short.length > 1) return false;
  let i = 0;
  while (i < short.length && short[i] === long[i]) i++;
  return short.slice(short.length === long.length ? i + 1 : i) === long.slice(i + 1);
}

const flat = (name: string) => plain(name).replace(/[^a-z0-9\u0621-\u064a]+/g, '');
function sameShop(a: { name: string; kind: string }, b: { name: string; kind: string }): boolean {
  if (flat(a.name) === flat(b.name)) return true;
  const [mine, other] = [soundsOf(a.name), soundsOf(b.name)];
  // One name can be written as one word or two, such as Semiramis and سمير اميس.
  const joined = mine.join('');
  if (joined.length > 3 && oneOff(joined, other.join(''))) return true;
  const alike = a.kind === b.kind || (EAT.has(a.kind) && EAT.has(b.kind));
  if (mine.some((s) => s.length > 4 && other.some((o) => o.length > 4 && oneOff(s, o)))) return true;
  return mine.some((s) => other.includes(s) && (s.length > 2 || (s.length === 2 && alike)));
}

/** What a sign would say: one language, without the branch, the city or anything in brackets. */
export function signName(name: string): string {
  const first = name.replace(/[([{].*$/, '').split(/\s+[-–—|/]\s*|\s*[|–—/]\s*|\s+-|-\s+/).find((s) => /\p{L}{2}/u.test(s)) ?? '';
  const [run = ''] = first.match(/[\u0600-\u06ff][\u0600-\u06ff\s\d'.&]*|[a-z\u00c0-\u024f][a-z\u00c0-\u024f\s\d'’.&+]*/iu) ?? [];
  return run.replace(/(?<!\sof)\s+(فرع|branch|franchise|raml station|elraml|محطة الرمل|egypt|alexandria|الإسكندرية|الاسكندرية|اسكندرية|سابقاً)(\s.*)?$/iu, '').replace(/\s+/g, ' ').replace(/[\s.&]+$/, '').trim();
}

const NO_SHOP = /شارع|ميدان|دكتور|عيادة|مستشفى|street|square|clinic|hospital|\d{5}/i;

/**
 * Shops from Overture that the map doesn't have yet, surest first. `known` always wins.
 * `barred` says where no shop may stand, such as on university grounds.
 */
export function overtureShops(raw: Overture, known: readonly Place[], barred: (p: Pt) => boolean): Place[] {
  const spot = ({ at }: Overture[number]) => at.join();
  const piles = new Map<string, number>();
  for (const p of raw) piles.set(spot(p), (piles.get(spot(p)) ?? 0) + 1);
  const found: { place: Place; full: string }[] = [];
  const all = () => [...known.map((p) => ({ place: p, full: p.name })), ...found];
  for (const p of raw.toSorted((a, b) => b.confidence - a.confidence || (a.id < b.id ? -1 : 1))) {
    const kind = KINDS[p.detail ?? ''];
    const name = signName(p.name);
    if (!kind || (p.confidence < SURE && !CONFIRMED.has(p.id)) || (p.status && p.status !== 'open') || piles.get(spot(p))! >= PILE) continue;
    if (LEFT_OUT.has(p.name) || name.length < 2 || name.length > LONGEST || NO_SHOP.test(p.name)) continue;
    const at = project(p.at);
    if (barred(at)) continue;
    const near = all().filter((o) => Math.hypot(o.place.at[0] - at[0], o.place.at[1] - at[1]) < SAME);
    if (near.some((o) => sameShop({ name: p.name, kind }, { name: o.full, kind: o.place.kind }))) continue;
    if (found.some((o) => flat(o.place.name) === flat(name) && Math.hypot(o.place.at[0] - at[0], o.place.at[1] - at[1]) < TWICE)) continue;
    found.push({ place: { id: `ovt/${p.id}`, at, name, kind }, full: p.name });
  }
  return found.map((f) => f.place);
}
