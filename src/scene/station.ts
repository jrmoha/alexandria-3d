import { distToLine, inRing, type Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { curved, distToTram, tramTracks } from '../shared/tram.ts';
import type { Box } from './details.ts';
import { createTrack, distanceAlong, offsetLine, pointAt } from './tramPath.ts';

/**
 * The tram platforms and shelters of Raml Station. The outlines and spots are from OSM (the ids are the keys),
 * in the map's meters. They are not in raml.json, because its format has no field for them.
 */
export const PLATFORMS: ReadonlyMap<string, [Pt, Pt, Pt, Pt]> = new Map([
  ['way/614224646', [[137.89, -144.7], [139.3, -143.2], [155.59, -156.45], [154.64, -157.33]]],
  ['way/614224647', [[144.38, -137.18], [147.02, -134.54], [161.66, -150.98], [160.99, -151.8]]],
]);
export const SHELTERS: ReadonlyMap<string, Pt> = new Map([
  ['node/9388509233', [122.24, -145.99]],
  ['node/9388509247', [-68.92, -7.78]],
]);

type Spot = [x: number, y: number, z: number];
type Tools = { put: (along: number, up: number, out: number, size: Box['size'], color: number, tilt?: number) => Box };

const CONCRETE = 0xd2c6ae;
const PILLAR = 0x6b4a38;
const POLE = 0x5b6468;
const STEEL = 0x8d979b;
/** Low enough to walk onto like a sidewalk. */
export const PLATFORM_TOP = 0.24;
const ROOF = 3.7;
export const WIRE = 5.55;
const POLE_EVERY = 28;
/** Beside the track, or on the far side of the road when the tram runs along one. */
const POLE_OUT = [2.7, 4.5, 6.5, 8.5, 10.5];
/** Up to this far a pole holds the wire with an arm, and beyond that with a cable. */
const ARM = 3.6;

function local([x, z]: Pt, turn: number): Tools {
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return {
    put: (along, up, out, size, color, tilt = 0) => ({ at: [x + c * along + s * out, up, z - s * along + c * out], size, turn, color, tilt }),
  };
}

const middle = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
const apart = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** A platform as a middle, a length, a width and a turn. */
export function platformFrame([a, b, c, d]: [Pt, Pt, Pt, Pt]) {
  const [start, end] = [middle(a, b), middle(c, d)];
  return {
    at: middle(start, end), length: apart(start, end), width: (apart(a, b) + apart(c, d)) / 2,
    turn: Math.atan2(-(end[1] - start[1]), end[0] - start[0]),
  };
}

const pillarsAlong = (length: number) => {
  const count = Math.max(3, Math.round(length / 5));
  return Array.from({ length: count }, (_, i) => ((i + 0.5) / count - 0.5) * length);
};

/** Where benches stand on a platform: halfway between two pillars. */
const benchesAlong = (length: number) => {
  const pillars = pillarsAlong(length);
  return pillars.slice(1).map((along) => along - length / pillars.length / 2);
};

/** The middle and the turn of every bench on the platforms. */
export const platformBenches = (): { at: Pt; turn: number }[] => [...PLATFORMS.values()].flatMap((corners) => {
  const { at: [x, z], length, turn } = platformFrame(corners);
  return benchesAlong(length).map((along) => ({ at: [x + Math.cos(turn) * along, z - Math.sin(turn) * along], turn }));
});

function platform(corners: [Pt, Pt, Pt, Pt]): Box[] {
  const { at, length, width, turn } = platformFrame(corners);
  const { put } = local(at, turn);
  const worn = (box: Box, how: Box['worn'] = 'concrete'): Box => ({ ...box, worn: how });
  return [
    worn(put(0, PLATFORM_TOP / 2, 0, [length, PLATFORM_TOP, width], 0xb9ae99)),
    ...[-1, 1].map((s) => worn(put(0, PLATFORM_TOP / 2 + 0.01, s * (width / 2 - 0.07), [length + 0.02, PLATFORM_TOP, 0.16], 0xe0b93a), 'edge')),
    // A flat concrete roof with a thicker edge, on one row of brown pillars.
    worn(put(0, ROOF, 0, [length + 1, 0.16, width + 0.9], CONCRETE)),
    ...[-1, 1].map((s) => worn(put(0, ROOF + 0.06, s * (width / 2 + 0.45), [length + 1.1, 0.34, 0.12], 0xe4d9c1))),
    ...[-1, 1].map((s) => worn(put(s * (length / 2 + 0.5), ROOF + 0.06, 0, [0.12, 0.34, width + 0.9], 0xe4d9c1))),
    ...pillarsAlong(length).flatMap((along) => [
      worn(put(along, ROOF / 2, 0, [0.42, ROOF, 0.42], PILLAR)),
      worn(put(along, ROOF - 0.2, 0, [0.8, 0.24, width + 0.3], CONCRETE)),
    ]),
    // Benches between the pillars.
    ...benchesAlong(length).flatMap((along) => [
      put(along, 0.68, 0, [2.2, 0.08, 0.46], 0x7a5436),
      ...[-0.9, 0.9].map((k) => put(along + k, 0.45, 0, [0.08, 0.42, 0.4], 0x3c4042)),
    ]),
  ];
}

/** The way a shelter faces: its open side looks at the nearest road. */
function shelterTurn(at: Pt, area: Area): number {
  const roads = area.streets.filter((s) => s.kind !== 'foot');
  let best = { gap: Infinity, turn: 0 };
  for (let i = 0; i < 24; i++) {
    const turn = (i / 24) * Math.PI * 2;
    const ahead: Pt = [at[0] + Math.sin(turn) * 3, at[1] + Math.cos(turn) * 3];
    const gap = Math.min(...roads.map((s) => distToLine(ahead, s.line) - s.width / 2));
    if (gap < best.gap - 1e-6) best = { gap, turn };
  }
  return best.turn;
}

function shelter(at: Pt, turn: number): Box[] {
  const { put } = local(at, turn);
  return [
    ...[-1.7, 1.7].flatMap((x) => [-0.6, 0.6].map((z) => put(x, 1.25, z, [0.09, 2.5, 0.09], STEEL))),
    put(0, 2.55, 0.1, [3.9, 0.12, 1.75], 0x2464a8, 0.06),
    put(0, 1.35, -0.62, [3.4, 1.7, 0.04], 0x9fb6bd),
    put(0, 0.52, -0.3, [2.8, 0.07, 0.42], 0x7a5436),
    ...[-1.2, 1.2].map((x) => put(x, 0.28, -0.3, [0.07, 0.46, 0.36], STEEL)),
    put(1.72, 1.4, 0, [0.06, 1.5, 0.95], 0xe9e4d6),
  ];
}

/** Spots for the poles that carry the wire, clear of roads and walls. */
export function wirePoles(area: Area): { at: Pt; over: Pt }[] {
  if (!area.tram) return [];
  const track = createTrack(area.tram.line);
  const wire = createTrack(curved(area.tram.line));
  const sides = POLE_OUT.flatMap((out) => [out, -out]).map((by) => createTrack(offsetLine(area.tram!.line, by)));
  const { minX, maxX, minZ, maxZ } = area.bounds;
  const platforms = [...PLATFORMS.values()];
  const free = (p: Pt) =>
    p[0] > minX && p[0] < maxX && p[1] > minZ && p[1] < maxZ &&
    distToTram(p, area) > 2 &&
    !area.sea.some((s) => inRing(p, s)) && !platforms.some((q) => inRing(p, q)) &&
    area.streets.every((s) => s.kind === 'foot' || distToLine(p, s.line) > s.width / 2 + 0.3) &&
    area.buildings.every((b) => !inRing(p, b.outer) && distToLine(p, [...b.outer, b.outer[0]!]) > 0.4);
  const poles: { at: Pt; over: Pt }[] = [];
  for (let d = POLE_EVERY / 2; d < track.length; d += POLE_EVERY) {
    const found = sides.flatMap((side) => [0, 4, -4, 8, -8].map((shift) => {
      const t = (d + shift) / track.length;
      return { at: pointAt(side, t * side.length), over: pointAt(wire, t * wire.length) };
    })).find((p) => free(p.at));
    if (found) poles.push(found);
  }
  return poles;
}

function pole({ at, over }: { at: Pt; over: Pt }): Box[] {
  const reach = apart(at, over);
  const { put } = local(at, Math.atan2(-(over[1] - at[1]), over[0] - at[0]));
  return [
    put(0, 3.3, 0, [0.2, 6.6, 0.2], POLE),
    put(0, 0.35, 0, [0.42, 0.7, 0.42], 0x474d50),
    ...(reach > ARM ? [] : [put(reach / 2, 6.1, 0, [reach + 0.5, 0.08, 0.08], POLE)]),
    put(reach, (WIRE + 6.1) / 2, 0, [0.05, 6.1 - WIRE, 0.05], 0x3a3d40),
  ];
}

/** Platforms, shelters and poles as boxes, and the tram's wire as pairs of points. */
export function station(area: Area): { boxes: Box[]; wires: Spot[] } {
  if (!area.tram) return { boxes: [], wires: [] };
  const poles = wirePoles(area);
  // The second track's wires hang from cables between the two, level with the poles.
  const tracks = tramTracks(area).map(curved);
  const beside = tracks[1] && createTrack(tracks[1]);
  const across = beside ? poles.map((p): [Pt, Pt] => [p.over, pointAt(beside, distanceAlong(beside, p.over))]) : [];
  const hung = [[area.tram.line[0]!, ...poles.map((p) => p.over), area.tram.line.at(-1)!]];
  if (beside) hung.push([beside.line[0]!, ...across.map(([, b]) => b).toSorted((a, b) => distanceAlong(beside, a) - distanceAlong(beside, b)), beside.line.at(-1)!]);
  const carrier: Spot[] = hung.flatMap((ends) => ends.slice(1).flatMap((b, i): Spot[] => {
    const a = ends[i]!;
    const m = middle(a, b);
    // The upper wire hangs down in the middle, and short pieces hold the lower one.
    return [[a[0], 6.1, a[1]], [m[0], 5.72, m[1]], [m[0], 5.72, m[1]], [b[0], 6.1, b[1]], [m[0], 5.72, m[1]], [m[0], WIRE, m[1]]];
  }));
  const spans = poles.filter((p) => apart(p.at, p.over) > ARM)
    .flatMap(({ at, over }): Spot[] => [[at[0], 6.55, at[1]], [over[0], 6.1, over[1]]]);
  spans.push(...across.flatMap(([a, b]): Spot[] => [[a[0], 6.1, a[1]], [b[0], 6.1, b[1]]]));
  return {
    boxes: [
      ...[...PLATFORMS.values()].flatMap(platform),
      ...[...SHELTERS.values()].flatMap((at) => shelter(at, shelterTurn(at, area))),
      ...poles.flatMap(pole),
    ],
    wires: [...tracks.flatMap((line) => line.slice(1).flatMap((b, i): Spot[] => [[line[i]![0], WIRE, line[i]![1]], [b[0], WIRE, b[1]]])), ...carrier, ...spans],
  };
}

/** What the player walks around: the pillars and the shelters' back walls. */
export function stationOutlines(area: Area): Pt[][] {
  if (!area.tram) return [];
  const ring = (at: Pt, turn: number, along: number, out: number, halfAlong: number, halfOut: number): Pt[] => {
    const { put } = local(at, turn);
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i = 0, j = 0]): Pt => {
      const spot = put(along + i * halfAlong, 0, out + j * halfOut, [0, 0, 0], 0).at;
      return [spot[0], spot[2]];
    });
  };
  return [
    ...[...PLATFORMS.values()].flatMap((corners) => {
      const { at, length, turn } = platformFrame(corners);
      return pillarsAlong(length).map((along) => ring(at, turn, along, 0, 0.21, 0.21));
    }),
    ...[...SHELTERS.values()].map((at) => ring(at, shelterTurn(at, area), 0, -0.4, 1.75, 0.3)),
  ];
}
