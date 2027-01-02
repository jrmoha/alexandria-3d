import { distToLine, inRing, nearBox, nearestOnSegment, type Pt } from '../shared/geometry.ts';
import { pick } from '../shared/hash.ts';
import type { Area } from '../shared/schema.ts';
import { distToTram } from '../shared/tram.ts';
import { lampPositions } from './lampPositions.ts';
import { type Label, namesBehind } from './labels.ts';
import { BINS, FOUNTAINS, TAPS } from './osmObjects.ts';
import { REAL_SHOPS } from './shops/real.ts';
import { sidewalks } from './sidewalks.ts';
import { PLATFORMS, SHELTERS, wirePoles } from './station.ts';
import { wallsOf } from './walls.ts';
import { terminalOutlines } from './terminal.ts';
import { MASTS } from './trianonPlace.ts';
import { worshipFronts, worshipOutlines } from './worshipPlace.ts';

export const FOUNTAIN_RADIUS = 2.2;

export type Placed = { at: Pt; turn: number; key: string };
export type StreetPlaces = { kiosks: Placed[]; ads: Placed[]; tables: Placed[]; pots: Placed[]; bins: Placed[]; stops: Label[] };

/** Our road widths don't quite match OSM's points, so some of its bins would stand in a roadway. */
const onRoad = (at: Pt, streets: Area['streets']) => streets.some((s) => s.kind !== 'foot' && distToLine(at, s.line) < s.width / 2);

/** Half a bin and a little room. */
const BIN = 0.4;
/** Whether a bin can stand where OSM has it: not in a roadway, and not in or right at a wall. */
const inWall = (at: Pt, { buildings }: Area) => buildings.some(({ outer }) => inRing(at, outer) || distToLine(at, [...outer, outer[0]!]) < BIN);
const binFits = (at: Pt, area: Area) => !onRoad(at, area.streets) && !inWall(at, area);

/** Everything that must stay free: roads, walls, trees, lamps, the tram and what is already placed. */
function createRoom(area: Area) {
  const lamps = lampPositions(area);
  const poles = wirePoles(area).map((p) => p.at);
  const rings = [...worshipOutlines(area), ...terminalOutlines(area), ...PLATFORMS.values()];
  const taken: { at: Pt; r: number }[] = [
    ...lamps.map((at) => ({ at, r: 0.5 })), ...poles.map((at) => ({ at, r: 0.5 })), ...area.trees.map((at) => ({ at, r: 0.8 })),
    ...MASTS.map(({ at }) => ({ at, r: 0.5 })), ...[...SHELTERS.values()].map((at) => ({ at, r: 2.6 })), ...[...FOUNTAINS.values()].map((at) => ({ at, r: FOUNTAIN_RADIUS + 0.5 })),
    ...[...[...BINS.values()].filter((at) => binFits(at, area)), ...TAPS.values()].map((at) => ({ at, r: 0.5 })),
    ...worshipFronts(area).map(({ spot, place }) => ({ at: spot(...place.board), r: 2.2 })),
  ];
  const { minX, maxX, minZ, maxZ } = area.bounds;
  // Nothing placed here needs more room than this to a road's edge or a wall.
  const FAR = 12;
  const streets = area.streets.map((s) => ({ ...s, near: nearBox(s.line, s.width / 2 + FAR) }));
  const buildings = area.buildings.map((b) => ({ ring: [...b.outer, b.outer[0]!], near: nearBox(b.outer, FAR) }));
  const corners = sidewalks(area).corners.map(({ ring }) => ({ ring: [...ring, ring[0]!], near: nearBox(ring, FAR) }));
  const free = (p: Pt, r: number, wall = r) =>
    p[0] > minX + r && p[0] < maxX - r && p[1] > minZ + r && p[1] < maxZ - r &&
    taken.every((t) => Math.hypot(t.at[0] - p[0], t.at[1] - p[1]) > t.r + r) &&
    streets.every((s) => !s.near(p) || distToLine(p, s.line) > s.width / 2 + r) &&
    corners.every((c) => !c.near(p) || (!inRing(p, c.ring) && distToLine(p, c.ring) > r)) &&
    distToTram(p, area) > 1.8 + r &&
    !area.sea.some((s) => inRing(p, s) || distToLine(p, [...s, s[0]!]) < 2) &&
    !area.greens.some((g) => inRing(p, g.outer)) &&
    rings.every((ring) => !inRing(p, ring) && distToLine(p, [...ring, ring[0]!]) > r) &&
    buildings.every((b) => !b.near(p) || (!inRing(p, b.ring) && distToLine(p, b.ring) > wall));
  return { free, take: (at: Pt, r: number) => taken.push({ at, r }) };
}

/** Turns something toward the nearest road. */
function towardRoad(at: Pt, streets: Area['streets']): number {
  let best = { gap: Infinity, q: at };
  for (const s of streets) {
    if (s.kind === 'foot') continue;
    for (let i = 1; i < s.line.length; i++) {
      const q = nearestOnSegment(at, s.line[i - 1]!, s.line[i]!);
      const gap = Math.hypot(q[0] - at[0], q[1] - at[1]);
      if (gap < best.gap) best = { gap, q };
    }
  }
  return Math.atan2(best.q[0] - at[0], best.q[1] - at[1]);
}

/** Spots around a place, the nearest first. */
const around = (at: Pt): Pt[] => Array.from({ length: 24 }, (_, r) => (r + 1) * 0.25).flatMap((r) => Array.from({ length: 24 }, (_, i): Pt =>
  [at[0] + Math.cos((i / 12) * Math.PI) * r, at[1] + Math.sin((i / 12) * Math.PI) * r]));

/** Spots along both sides of the main streets, this far behind the curb. */
function alongStreets(area: Area, every: number, behind: number): Placed[] {
  const spots: Placed[] = [];
  for (const { id, line, width, kind } of area.streets) {
    if (kind === 'foot' || (kind === 'minor' && width < 7)) continue;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      for (let d = every / 2, k = 0; d < length; d += every, k++) {
        const side = k % 2 ? 1 : -1;
        const out = (width / 2 + behind) * side;
        spots.push({ at: [a[0] + ux * d - uz * out, a[1] + uz * d + ux * out], turn: Math.atan2(uz * side, -ux * side), key: `${id}/${i}/${k}` });
      }
    }
  }
  return spots;
}

/**
 * Street objects. Bus stops, fountains, bins and taps are from OSM. Kiosks, ad boards, café tables
 * and plant pots are made up by rule, see docs/decisions/002-decorative-detail.md.
 */
export function streetPlaces(area: Area, signs: readonly Label[]): StreetPlaces {
  const { free, take } = createRoom(area);
  const hides = namesBehind(signs);
  const found: StreetPlaces = { kiosks: [], ads: [], tables: [], pots: [], bins: [], stops: [] };
  const add = (list: Placed[], spot: Placed, r: number, apart = 0, wall = r) => {
    if (!free(spot.at, r, wall) || list.some((o) => Math.hypot(o.at[0] - spot.at[0], o.at[1] - spot.at[1]) < apart)) return false;
    list.push(spot);
    take(spot.at, r);
    return true;
  };

  // A name board for every bus stop in OSM, on the nearest free spot.
  for (const { id, name, at } of area.places.filter((p) => p.kind === 'bus_station')) {
    if (area.buildings.some((b) => inRing(at, b.outer))) continue;
    const near = [0, 2, 4, 6, 8, 10].flatMap((r) => Array.from({ length: r ? 12 : 1 }, (_, i): Pt =>
      [at[0] + Math.cos((i / 12) * Math.PI * 2) * r, at[1] + Math.sin((i / 12) * Math.PI * 2) * r]));
    const spot = near.find((p) => free(p, 1.9));
    if (!spot) continue;
    take(spot, 1.9);
    found.stops.push({ id, name, kind: 'shop', at: [spot[0], 2.4, spot[1]], turn: towardRoad(spot, area.streets), size: 0.46, maxWidth: 3 });
  }

  // Tables and pots in front of real cafés.
  const cafes = new Set(area.places.filter((p) => p.kind === 'cafe' || p.kind === 'ice_cream').map((p) => p.id));
  for (const sign of signs) {
    if (!cafes.has(sign.id) || sign.kind !== 'shop') continue;
    const front = (along: number, out: number): Pt => [
      sign.at[0] + Math.cos(sign.turn) * along + Math.sin(sign.turn) * out, sign.at[2] - Math.sin(sign.turn) * along + Math.cos(sign.turn) * out,
    ];
    const half = (sign.maxWidth + 0.25) / 2;
    if (REAL_SHOPS.get(sign.id)?.cloth) {
      // Street photo 5 shows plants on both sides of this door, and no tables.
      for (const s of [-1, 1]) add(found.pots, { at: front(s * 1.4, 0.6), turn: 0, key: `${sign.id}/${s}` }, 0.32, 0, 0.3);
      continue;
    }
    for (const s of [-1, 1]) {
      add(found.pots, { at: front(s * (half - 0.2), 0.75), turn: 0, key: `${sign.id}/${s}` }, 0.32, 0, 0.3);
      add(found.tables, { at: front(s * Math.max(0.95, half - 1), 2), turn: sign.turn + s * 0.3, key: `${sign.id}/${s}` }, 0.8, 0, 0.8);
    }
  }

  // The Cecil has tables along its wall toward the sea, as in the photo.
  const cecil = area.buildings.find((b) => b.id === 'way/110658142');
  if (cecil) {
    const wall = wallsOf(cecil, []).reduce((best, w) => (w.normal[1] < best.normal[1] ? w : best));
    for (let d = 3; d < wall.length - 2; d += 3.1) {
      const at: Pt = [wall.a[0] + wall.dir[0] * d + wall.normal[0] * 0.85, wall.a[1] + wall.dir[1] * d + wall.normal[1] * 0.85];
      add(found.tables, { at, turn: wall.turn + d, key: `cecil/${d}` }, 0.6, 0, 0.6);
    }
  }

  for (const spot of alongStreets(area, 19, 1.7)) {
    if (pick(spot.key, 'kiosk', 0, 2) === 0 && !hides(spot.at, 1.1)) add(found.kiosks, spot, 1.35, 75, 2.6);
  }
  for (const spot of alongStreets(area, 23, 0.75)) {
    if (pick(spot.key, 'ad', 0, 2) < 2 && !hides(spot.at, 0.7)) add(found.ads, { ...spot, turn: spot.turn + Math.PI / 2 }, 0.6, 55, 0.9);
  }

  // Bins in a roadway or a wall go to the nearest free spot beside it. Last, so that nothing else has to make room for them.
  for (const [key, at] of BINS) {
    if (binFits(at, area)) found.bins.push({ key, at, turn: 0 });
    // From a wall it goes far enough not to stand in front of a door.
    else around(at).some((p) => add(found.bins, { key, at: p, turn: 0 }, BIN, 0, inWall(at, area) ? 1.2 : BIN));
  }
  return found;
}

/** What the player walks around. */
export function streetOutlines({ kiosks, tables }: StreetPlaces): Pt[][] {
  const square = ({ at, turn }: Placed, half: number): Pt[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i = 0, j = 0]) => [
    at[0] + (Math.cos(turn) * i + Math.sin(turn) * j) * half, at[1] + (-Math.sin(turn) * i + Math.cos(turn) * j) * half,
  ]);
  return [
    ...MASTS.map((m) => square(m, 0.25)), ...kiosks.map((k) => square(k, 1.1)), ...tables.map((t) => square(t, 0.35)),
    ...[...FOUNTAINS.values()].map((at) => Array.from({ length: 12 }, (_, i): Pt =>
      [at[0] + Math.cos((i / 6) * Math.PI) * FOUNTAIN_RADIUS, at[1] + Math.sin((i / 6) * Math.PI) * FOUNTAIN_RADIUS])),
  ];
}
