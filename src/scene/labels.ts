import { distToLine, inRing, nearestOnSegment, type Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { scriptOf } from '../shared/scriptRuns.ts';

export const MAX_LABELS = 40;
export const SIGN_REACH = 15;
const SIGN_SIZE = 0.46;
const SIGN_HEIGHT = 0.72;
const SIGN_LOW = 2.98;
const SIGN_ROW = 0.9;

export type Label = {
  id: string;
  name: string;
  kind: 'street' | 'shop';
  at: [x: number, y: number, z: number];
  /** Turn around y. Shop signs face this way; street names read along it. */
  turn: number;
  size: number;
  maxWidth: number;
};

/** A rough text width. NameText shrinks the text if the real one is wider. */
export const estimateWidth = (name: string, size: number) =>
  [...name].reduce((sum, c) => sum + (c === ' ' ? 0.3 : scriptOf(c) === 'arabic' ? 0.52 : 0.62), 0) * size;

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
  for (const p of places.filter((q) => q.kind === 'square')) {
    labels.push({
      id: p.id, name: p.name, kind: 'street', at: [p.at[0], 0.17, p.at[1]], turn: 0, size: 1.6, maxWidth: 16,
    });
  }
  return labels;
}

type Wall = { key: string; a: Pt; b: Pt; length: number; normal: Pt };

/** One sign per named place, on the nearest wall that has open air in front of it. */
export function shopSigns({ places, buildings }: Pick<Area, 'places' | 'buildings'>): Label[] {
  const rings = buildings.map((b) => b.outer);
  const walls: Wall[] = buildings.flatMap((building) =>
    building.outer.flatMap((a, i): Wall[] => {
      const b = building.outer[(i + 1) % building.outer.length]!;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (length < 1.5) return [];
      const side: Pt = [(b[1] - a[1]) / length, -(b[0] - a[0]) / length];
      const probe: Pt = [(a[0] + b[0]) / 2 + side[0] * 0.01, (a[1] + b[1]) / 2 + side[1] * 0.01];
      const normal: Pt = inRing(probe, building.outer) ? [-side[0], -side[1]] : side;
      return [{ key: `${building.id}/${i}`, a, b, length, normal }];
    }),
  );
  const taken = new Map<string, { s: number; width: number; row: number }[]>();
  const signs: Label[] = [];

  for (const place of places) {
    if (place.kind === 'square' || place.kind === 'tram_stop') continue;
    const near = walls
      .map((wall) => {
        const q = nearestOnSegment(place.at, wall.a, wall.b);
        return { wall, q, gap: Math.hypot(q[0] - place.at[0], q[1] - place.at[1]) };
      })
      .filter((w) => w.gap <= SIGN_REACH)
      .toSorted((x, y) => x.gap - y.gap);

    search: for (const { wall, q } of near) {
      const { a, b, length, normal } = wall;
      const width = Math.min(estimateWidth(place.name, SIGN_SIZE) * 1.05 + 0.4, 7, length - 0.2);
      const along = (s: number): Pt => [a[0] + ((b[0] - a[0]) * s) / length, a[1] + ((b[1] - a[1]) * s) / length];
      const wanted = Math.hypot(q[0] - a[0], q[1] - a[1]);
      const others = taken.get(wall.key) ?? [];
      for (let row = 0; row < 4; row++) {
        for (let shift = 0; shift <= 6; shift += 0.5) {
          for (const sign of [1, -1]) {
            const s = Math.min(length - width / 2 - 0.1, Math.max(width / 2 + 0.1, wanted + shift * sign));
            const [x, z] = along(s);
            if (Math.hypot(x - place.at[0], z - place.at[1]) > SIGN_REACH) continue;
            if (others.some((o) => o.row === row && Math.abs(o.s - s) < (o.width + width) / 2 + 0.15)) continue;
            const open = [-0.5, 0, 0.5].every((k) => {
              const [ex, ez] = along(s + k * width);
              return [0.15, 1].every((d) => !rings.some((r) => inRing([ex + normal[0] * d, ez + normal[1] * d], r)));
            });
            if (!open) continue;
            taken.set(wall.key, [...others, { s, width, row }]);
            signs.push({
              id: place.id, name: place.name, kind: 'shop', size: SIGN_SIZE, maxWidth: width - 0.25,
              at: [x + normal[0] * 0.08, SIGN_LOW + row * SIGN_ROW, z + normal[1] * 0.08],
              turn: Math.atan2(normal[0], normal[1]),
            });
            break search;
          }
        }
      }
    }
  }
  return signs;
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
  const spots = [3, -3, 4, -4]
    .map((side): Pt => [q[0] - uz * side, q[1] + ux * side])
    .filter((p) => area.buildings.every((o) => !inRing(p, o.outer) && distToLine(p, [...o.outer, o.outer[0]!]) > 2.2));
  const room = (p: Pt) => Math.min(...area.streets.map((s) => distToLine(p, s.line) - s.width / 2));
  const at = spots.toSorted((m, n) => room(n) - room(m))[0];
  if (!at) return null;
  return { name: stop.name, at, turn: Math.atan2(-uz, ux) };
}
