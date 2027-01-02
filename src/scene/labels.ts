import { ADDA_DOORS, addaDoors } from './eastPlace.ts';
import { distToLine, inRing, insideAny, nearestOnSegment, type Pt } from '../shared/geometry.ts';
import { pick } from '../shared/hash.ts';
import type { Area } from '../shared/schema.ts';
import { distToTram } from '../shared/tram.ts';
import { scriptOf } from '../shared/scriptRuns.ts';
import { storeys } from '../shared/storeys.ts';
import { bayCount } from './kit/layout.ts';
import { REAL_SHOPS } from './shops/real.ts';
import { PLATE, plateSpots } from './shops/slatted.ts';
import { BASKIN_ROBBINS, STRAND, strandSpace } from './strandPlace.ts';
import { wallsOf } from './walls.ts';
import { hasOwnShape } from './worshipPlace.ts';

/** How many of the nearest names are drawn as sharp text. The rest are printed in one picture. */
export const MAX_LABELS = 10;
export const SIGN_REACH = 15;
const SIGN_SIZE = 0.5;
const SIGN_HEIGHT = 0.78;
const BOARD_OUT = 0.14;

export type Label = {
  id: string;
  name: string;
  kind: 'street' | 'shop' | 'blade';
  at: [x: number, y: number, z: number];
  /** Turn around y. Shop signs face this way; street names read along it. */
  turn: number;
  size: number;
  maxWidth: number;
};

/** A rough text width. NameText shrinks the text if the real one is wider. */
export const estimateWidth = (name: string, size: number) =>
  [...name].reduce((sum, c) => sum + (c === ' ' ? 0.3 : scriptOf(c) === 'arabic' ? 0.52 : 0.62), 0) * size;

/** From this far in front of a shop, nothing on the sidewalk should stand before its name. */
const NAME_VIEW = 8;

/** Whether something this wide on each side of a point would cover the name on a shop's board. */
export function namesBehind(signs: readonly Label[]): (p: Pt, half: number) => boolean {
  const names = plates(signs).filter((s) => s.kind === 'shop').map(({ at, turn, name, size, maxWidth }) => (
    { x: at[0], z: at[2], sin: Math.sin(turn), cos: Math.cos(turn), half: Math.min(maxWidth, estimateWidth(name, size)) / 2 }));
  return ([x, z], half) => names.some((n) => {
    const [dx, dz] = [x - n.x, z - n.z];
    const out = dx * n.sin + dz * n.cos;
    return out > 0 && out < NAME_VIEW && Math.abs(dx * n.cos - dz * n.sin) < n.half + half;
  });
}

const REPEAT = 90;

/** Names lying on the road, along its straight parts, readable with north up. */
export function streetLabels({ streets, places }: Pick<Area, 'streets' | 'places'>): Label[] {
  const labels: Label[] = [];
  const add = (street: Area['streets'][number], i: number) => {
    const [a, b] = [street.line[i]!, street.line[i + 1]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const full = Math.min(2, street.width * 0.32);
    const size = Math.min(full, (full * length * 0.9) / estimateWidth(street.name!, full));
    if (size < 0.5) return false;
    const [dx, dz] = b[0] >= a[0] ? [b[0] - a[0], b[1] - a[1]] : [a[0] - b[0], a[1] - b[1]];
    const count = Math.max(1, Math.round(length / REPEAT));
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count;
      const at: Label['at'] = [a[0] + (b[0] - a[0]) * t, 0.17, a[1] + (b[1] - a[1]) * t];
      const repeated = labels.some((l) => l.name === street.name && Math.hypot(l.at[0] - at[0], l.at[2] - at[2]) < 45);
      if (repeated) continue;
      labels.push({
        id: `${street.id}/${i}/${k}`, name: street.name!, kind: 'street', at,
        turn: Math.atan2(-dz, dx), size, maxWidth: (length / count) * 0.95,
      });
    }
    return true;
  };
  for (const street of streets.filter((s) => s.name)) {
    const segments = street.line.slice(1).map((p, i) => ({
      i, length: Math.hypot(p[0] - street.line[i]![0], p[1] - street.line[i]![1]),
    }));
    const longest = segments.toSorted((a, b) => b.length - a.length);
    longest.filter((s, k) => k === 0 || s.length > 40).forEach((s) => add(street, s.i));
  }
  // Some squares are also mapped as a street with the same name, which already has its label.
  const written = (name: string, at: Pt) => streets.some((s) => s.name === name && distToLine(at, s.line) < 20);
  for (const p of places.filter((q) => q.kind === 'square' && !written(q.name, q.at))) {
    labels.push({
      id: p.id, name: p.name, kind: 'street', at: [p.at[0], 0.17, p.at[1]], turn: 0, size: 1.6, maxWidth: 16,
    });
  }
  return labels;
}

/** How many openings a shop joins, before it has to share its wall with others. */
function frontBays({ id, kind }: Area['places'][number]): number {
  const real = REAL_SHOPS.get(id);
  if (real) return real.bays;
  if (kind === 'place_of_worship' || kind === 'kiosk' || kind === 'atm') return 1;
  if (kind === 'supermarket' || kind === 'cinema' || kind === 'bank') return 3;
  return [1, 1, 2, 2, 2, 3][pick(id, 'front-bays', 0, 5)]!;
}

/** A photo can tell which way a shop faces. */
function facesRight(id: string, normal: Pt) {
  const faces = REAL_SHOPS.get(id)?.faces;
  return !faces || (normal[0] * faces[0] + normal[1] * faces[1]) / Math.hypot(...faces) > 0.8;
}

/** From Overture Maps: the shop is real, but its spot is only about right. */
const isGuess = (id: string) => id.startsWith('ovt/');

const NOT_SHOPS = new Set(['square', 'tram_stop', 'artwork', 'attraction', 'bus_station']);
/** Projecting signs stand out from the wall by this much at their middle. */
const BLADE_OUT = 1;
const BLADE_WIDTH = 1.5;

/**
 * One sign per named place, on the nearest wall that has open air in front of it: a wide board over
 * its own window bays, or, where the boards are taken, a sign that sticks out from the wall above.
 * Shops from Overture come last and only get a free front. `plain` buildings have no shop fronts, so they get none.
 */
export function shopSigns({ places, buildings, plain }: Pick<Area, 'places' | 'buildings'> & { plain?: ReadonlySet<string> }): Label[] {
  const built = insideAny(buildings.map((b) => b.outer));
  const columns = insideAny(strandSpace(buildings));
  const walls = buildings.flatMap((b) => {
    const { each } = storeys(b.height);
    return wallsOf(b, []).filter((w) => w.length >= 1.5).map((w) => ({ ...w, key: `${b.id}/${w.seed}`, of: b.id, each }));
  });
  const doors = addaDoors({ buildings });
  const taken = new Map<string, { s: number; width: number; row: number }[]>();
  const signs: Label[] = [];

  // Shops placed by a photo choose their wall first, then others whose look is known from one.
  const rank = ({ id }: { id: string }) => (id.startsWith('photo/') ? 0 : REAL_SHOPS.has(id) ? 1 : isGuess(id) ? 3 : 2);
  const order = places.toSorted((a, b) => rank(a) - rank(b));
  for (const place of order) {
    if (NOT_SHOPS.has(place.kind) || hasOwnShape(place.id)) continue;
    const guess = isGuess(place.id);
    const near = walls
      .map((wall) => {
        const { a, dir, length } = wall;
        const q = nearestOnSegment(place.at, a, [a[0] + dir[0] * length, a[1] + dir[1] * length]);
        return { wall, q, gap: Math.hypot(q[0] - place.at[0], q[1] - place.at[1]) };
      })
      .filter((w) => w.gap <= SIGN_REACH && facesRight(place.id, w.wall.normal) && !(guess && plain?.has(w.wall.of)) && (w.wall.of !== STRAND || place.id === BASKIN_ROBBINS))
      .toSorted((x, y) => x.gap - y.gap);

    search: for (const { wall, q } of near) {
      const { a, dir, normal, length, each } = wall;
      const along = (s: number): Pt => [a[0] + dir[0] * s, a[1] + dir[1] * s];
      const wanted = Math.hypot(q[0] - a[0], q[1] - a[1]);
      const others = taken.get(wall.key) ?? [];
      const bays = Math.max(1, bayCount(length));
      const bay = length / bays;
      const real = REAL_SHOPS.get(place.id);
      const least = real ? Math.min(bays, real.bays) : Math.min(bays, Math.ceil((estimateWidth(place.name, SIGN_SIZE) + 0.4) / bay), 2);
      const most = Math.min(bays, Math.max(least, frontBays(place)));
      // A place known from photos has a door at the street, so it looks for a wall with room for one.
      // First as wide as the shop wants to be, then narrower, then as a sign that sticks out.
      const tries = [...Array.from({ length: most - least + 1 }, (_, i) => ({ row: 0, wide: most - i })), ...(real || guess ? [] : [1, 2, 3]).map((row) => ({ row, wide: least }))];
      for (const { row, wide } of tries) {
        const width = row ? 0.3 : wide * bay - 0.16;
        const spots = row
          ? Array.from({ length: Math.max(1, Math.floor(length / 1.6)) }, (_, i) => (i + 0.5) * (length / Math.max(1, Math.floor(length / 1.6))))
          : Array.from({ length: bays - wide + 1 }, (_, i) => (i + wide / 2) * bay);
        for (const s of spots.toSorted((m, n) => Math.abs(m - wanted) - Math.abs(n - wanted))) {
          const [x, z] = along(s);
          if (Math.hypot(x - place.at[0], z - place.at[1]) > SIGN_REACH) continue;
          if (guess && doors.some((d) => Math.hypot(x - d[0], z - d[1]) < (width + ADDA_DOORS.wide) / 2)) continue;
          if (others.some((o) => o.row === row && Math.abs(o.s - s) < (o.width + width) / 2 + 0.05)) continue;
          const reach = row ? [0.15, 1, BLADE_OUT + BLADE_WIDTH / 2] : [0.15, 1];
          const open = [-0.5, 0, 0.5].every((k) => {
            const [ex, ez] = along(s + k * width);
            return reach.every((d): boolean => {
              const p: Pt = [ex + normal[0] * d, ez + normal[1] * d];
              return !built(p) && (wall.of === STRAND || !columns(p));
            });
          });
          if (!open) continue;
          taken.set(wall.key, [...others, { s, width, row }]);
          const out = row ? BLADE_OUT : BOARD_OUT;
          signs.push({
            id: place.id, name: real?.sign ?? place.name, kind: row ? 'blade' : 'shop', size: row ? 0.4 : (real?.letters ?? SIGN_SIZE),
            maxWidth: row ? BLADE_WIDTH - 0.2 : width - 0.25,
            at: [x + normal[0] * out, row ? each + 0.55 + (row - 1) * 0.66 : each * 0.87, z + normal[1] * out],
            turn: wall.turn + (row ? Math.PI / 2 : 0),
          });
          break search;
        }
      }
    }
  }
  return signs;
}
/** One shop can have its name on a few plates. Each is a sign of its own, whose id starts with the id of the shop. */
const PART = '#';
export const placeOf = (sign: string) => sign.split(PART)[0]!;
export const plates = (signs: readonly Label[]): Label[] => signs.flatMap((s) => {
  if (!REAL_SHOPS.get(s.id)?.cloth) return [s];
  return plateSpots(s.maxWidth, REAL_SHOPS.get(s.id)?.long).map((along, i) => ({
    ...s, id: `${s.id}${PART}${i}`, maxWidth: PLATE.wide - 0.25, at: [s.at[0] + Math.cos(s.turn) * along, s.at[1], s.at[2] - Math.sin(s.turn) * along],
  }));
});

/** The board and lettering colors of a sign, fixed per place. */
const BOARDS: [board: string, text: string][] = [
  ['#1f4e5f', '#fff6df'], ['#e9e6dc', '#a5231f'], ['#7a2424', '#fff6df'], ['#1c1c1e', '#f0d9a0'], ['#e3dfd2', '#1f3d78'],
  ['#2f5d3a', '#fff6df'], ['#c9a227', '#2a2016'], ['#2a2d55', '#fff6df'], ['#8a4a1f', '#fbe9c6'], ['#17181a', '#f4f4f0'],
];
export function signColors(sign: string): [board: string, text: string] {
  const id = placeOf(sign);
  const real = REAL_SHOPS.get(id);
  return real ? [real.board, real.text] : BOARDS[pick(id, 'board', 0, BOARDS.length - 1)]!;
}

export const BOARD_HEIGHT = SIGN_HEIGHT;

/** The ids of the closest labels, nearest first. */
export function nearestLabels(labels: readonly Label[], [x, z]: Pt, limit = MAX_LABELS): string[] {
  return labels
    .map((l) => ({ id: l.id, d: (l.at[0] - x) ** 2 + (l.at[2] - z) ** 2 }))
    .toSorted((a, b) => a.d - b.d)
    .slice(0, limit)
    .map((l) => l.id);
}

/** Labels still wanted keep their slot, and new ones fill the free slots. */
export function assignSlots(slots: readonly (string | null)[], wanted: readonly string[]): (string | null)[] {
  const keep = new Set(slots.filter((id) => id !== null && wanted.includes(id)));
  const fresh = wanted.filter((id) => !keep.has(id));
  return slots.map((id) => (id !== null && keep.has(id) ? id : (fresh.shift() ?? null)));
}

/** A free spot beside the track for the station's name board. */
export function stationSign(area: Area): { name: string; at: Pt; turn: number } | null {
  const line = area.tram?.line;
  const stop = area.places
    .filter((p) => p.kind === 'tram_stop' && p.name === 'محطة الرمل')
    .toSorted((p, q) => distToLine(p.at, line ?? []) - distToLine(q.at, line ?? []))[0];
  if (!line || !stop) return null;
  const segments = line.slice(1).map((b, i) => {
    const a = line[i]!;
    const q = nearestOnSegment(stop.at, a, b);
    return { a, b, q, gap: Math.hypot(q[0] - stop.at[0], q[1] - stop.at[1]) };
  });
  const { a, b, q } = segments.toSorted((m, n) => m.gap - n.gap)[0]!;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const spots = [3, -3, 4, -4, 7, -7]
    .map((side): Pt => [q[0] - uz * side, q[1] + ux * side])
    .filter((p) => distToTram(p, area) > 2.5 && area.buildings.every((o) => !inRing(p, o.outer) && distToLine(p, [...o.outer, o.outer[0]!]) > 2.2));
  const room = (p: Pt) => Math.min(...area.streets.map((s) => distToLine(p, s.line) - s.width / 2));
  const at = spots.toSorted((m, n) => room(n) - room(m))[0];
  if (!at) return null;
  return { name: stop.name, at, turn: Math.atan2(-uz, ux) };
}
