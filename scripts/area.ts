import type { Feature, FeatureCollection } from 'geojson';
import { z } from 'zod';
import { insideAny,
  distToLine, inRing, nearestOnSegment, type Pt, ringArea, ringCentroid, selfIntersects,
} from '../src/shared/geometry.ts';
import { BOUNDS, project } from '../src/shared/projection.ts';
import { type Area, areaSchema } from '../src/shared/schema.ts';
import { heightOfFloors } from '../src/shared/storeys.ts';
import { clipLine, clipRing, closeSea, cutRing } from '../src/shared/clip.ts';
import { fillBuildings, type KeepClear, placeTrees, placeYardTrees } from './filler.ts';
import { type Overture, overtureShops } from './overture.ts';
import { type Outlines, placeOutlines } from './open-buildings.ts';
import { type HeightMap, satelliteFloors } from './satellite.ts';
import { GATE, stairsAt } from '../src/scene/medicinePlace.ts';
import { generatedHeight, wallColor } from './style.ts';

export const overridesSchema = z.strictObject({
  buildings: z.record(
    z.string(),
    z.strictObject({ height: z.number().positive().optional(), name: z.string().optional() }),
  ),
  /** Yards that a free photo shows as open, by the building they belong to. No generated buildings stand there. */
  yards: z.record(z.string(), z.strictObject({ outer: z.array(z.tuple([z.number(), z.number()])).min(3), photo: z.url() })).optional(),
  /** Places from OSM or Overture that a photo shows somewhere else, with the reason. */
  moved: z.record(z.string(), z.strictObject({ at: z.tuple([z.number(), z.number()]), why: z.string().min(1) })).optional(),
  /** Shops that OSM doesn't have but a free photo shows. See docs/decisions/004-shops-from-photos.md. */
  places: z.record(
    z.string().startsWith('photo/'),
    z.strictObject({ at: z.tuple([z.number(), z.number()]), name: z.string().min(1), kind: z.string().min(1), photo: z.url() }),
  ),
});
export type Overrides = z.infer<typeof overridesSchema>;

const STREET: Record<string, { kind: 'major' | 'minor' | 'foot'; width: number }> = {
  trunk: { kind: 'major', width: 14 },
  trunk_link: { kind: 'major', width: 7 },
  primary: { kind: 'major', width: 12 },
  secondary: { kind: 'major', width: 10 },
  secondary_link: { kind: 'major', width: 7 },
  tertiary: { kind: 'major', width: 9 },
  residential: { kind: 'minor', width: 7 },
  unclassified: { kind: 'minor', width: 7 },
  service: { kind: 'minor', width: 4 },
  pedestrian: { kind: 'foot', width: 6 },
  footway: { kind: 'foot', width: 2.5 },
  path: { kind: 'foot', width: 2.5 },
  steps: { kind: 'foot', width: 2.5 },
};
/** Stops the build on a road type that isn't listed above, so a street can't go missing unseen. */
export function checkRoads(features: readonly Feature[]) {
  const lost = features.filter((f) => f.geometry.type === 'LineString' && tag(f, 'highway') && !STREET[tag(f, 'highway')!]);
  if (lost.length) throw new Error(`Unknown road types: ${lost.map((f) => `${f.id} (${tag(f, 'highway')})`).join(', ')}`);
}
const GREEN = new Set(['garden', 'park', 'grass']);
/** Grounds that have buildings on them. Real outlines may stand there, generated ones may not. */
const CAMPUS = new Set(['university', 'college', 'school', 'hospital', 'arts_centre']);
const TRAM_HALF = 3;
const RAIL_HALF = 5;

const tag = (f: Feature, key: string): string | undefined => f.properties?.[key];
const nameOf = (f: Feature) => tag(f, 'name:ar') ?? tag(f, 'name');
const named = (f: Feature) => {
  const name = nameOf(f);
  return name ? { name } : {};
};
const positive = (text: string | undefined) => {
  const n = Number.parseFloat(text ?? '');
  return n > 0 ? n : undefined;
};
const lineOf = (f: Feature): Pt[] =>
  f.geometry.type === 'LineString' ? f.geometry.coordinates.map((c) => project(c)) : [];

/** A courtyard cut by the edge of the map would leave a wall standing open, so it's left out. */
const onEdge = ([x, y]: Pt) =>
  Math.min(x - BOUNDS.minX, BOUNDS.maxX - x, y - BOUNDS.minZ, BOUNDS.maxZ - y) < 1e-6;

function polygonsOf(f: Feature): { id: string; outer: Pt[]; holes: Pt[][] }[] {
  const g = f.geometry;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  return polys.flatMap((rings, i) => {
    const [outer = [], ...holes] = rings.map((r) => clipRing(r.slice(0, -1).map((c) => project(c)), BOUNDS));
    if (!outer.length || ringArea(outer) < 4 || selfIntersects(outer)) return [];
    return [{ id: i ? `${f.id}#${i}` : String(f.id), outer, holes: holes.filter((h) => h.length && !h.some(onEdge)) }];
  });
}

export function heightOf(
  id: string, tags: { height?: string | undefined; levels?: string | undefined }, override?: number, seen?: number | null,
): Pick<Area['buildings'][number], 'height' | 'heightSource'> {
  if (override) return { height: override, heightSource: 'override' };
  const height = positive(tags.height);
  if (height) return { height, heightSource: 'tag' };
  const levels = positive(tags.levels);
  if (levels) return { height: heightOfFloors(levels), heightSource: 'levels' };
  if (seen) return { height: heightOfFloors(seen), heightSource: 'satellite' };
  return { height: generatedHeight(id), heightSource: 'generated' };
}

/** Joins lines that share an end point, and returns the results, longest first. */
export function joinTracks(lines: readonly Pt[][]): Pt[][] {
  const length = (l: Pt[]) => l.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - l[i - 1]![0], p[1] - l[i - 1]![1]) : 0), 0);
  const touch = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.01;
  const tracks = lines.map((l) => [...l]);
  for (let i = 0; i < tracks.length; i++) {
    for (let j = 0; j < tracks.length; j++) {
      const [a, b] = [tracks[i]!, tracks[j]!];
      if (i === j) continue;
      const next = touch(a.at(-1)!, b[0]!) ? b : touch(a.at(-1)!, b.at(-1)!) ? b.toReversed() : null;
      if (!next) continue;
      a.push(...next.slice(1));
      tracks.splice(j, 1);
      i = -1;
      break;
    }
  }
  return tracks.toSorted((a, b) => length(b) - length(a));
}

/** Some outlines in OSM reach across the middle of a street. This cuts them back to its edge and keeps the larger side. */
export function offRoads(ring: Pt[], roads: readonly { line: Pt[]; halfWidth: number }[]): Pt[] {
  let left = ring;
  const [xs, zs] = [ring.map((p) => p[0]), ring.map((p) => p[1])];
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  for (const { line, halfWidth } of roads) {
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      if (Math.max(a[0], b[0]) < x0 || Math.min(a[0], b[0]) > x1 || Math.max(a[1], b[1]) < z0 || Math.min(a[1], b[1]) > z1) continue;
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const steps = Math.ceil(length);
      const crosses = Array.from({ length: steps + 1 }, (_, k): Pt => [a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps])
        .some((p) => inRing(p, left) && distToLine(p, [...left, left[0]!]) > 0.5);
      if (!crosses) continue;
      const out: Pt = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length];
      const sides = [1, -1].map((s) => cutRing(left, [out[0] * s, out[1] * s], (a[0] * out[0] + a[1] * out[1]) * s + halfWidth));
      left = sides.toSorted((p, q) => ringArea(q) - ringArea(p))[0]!;
    }
  }
  return left;
}

const round = (n: number) => Math.round(n * 100) / 100 || 0;
const roundPt = (p: Pt): Pt => [round(p[0]), round(p[1])];
const roundAll = (ps: Pt[]) => ps.map(roundPt);

/** Google's outlines, and the generated buildings that must stay because their fronts were made by hand. */
export type Mix = { outlines: Outlines; pinned: ReadonlySet<string>; shops?: Overture };

/** Without a mix, every building that OSM lacks is generated. */
export function buildArea(raw: FeatureCollection, overrides: Overrides, heights: HeightMap, mix?: Mix): Area {
  const features = raw.features.toSorted((a, b) => (String(a.id) < String(b.id) ? -1 : 1));
  checkRoads(features);

  const roads = features.flatMap((f) => {
    const style = STREET[tag(f, 'highway') ?? ''];
    if (!style || style.kind === 'foot' || tag(f, 'tunnel')) return [];
    return [{ line: lineOf(f), halfWidth: (positive(tag(f, 'width')) ?? style.width) / 2 }];
  });
  const buildings: Area['buildings'] = features.filter((f) => tag(f, 'building')).flatMap((f) =>
    polygonsOf(f).map((p) => ({ ...p, outer: offRoads(p.outer, roads) })).map((p) => {
      const fix = overrides.buildings[p.id];
      const name = fix?.name ?? nameOf(f);
      return {
        ...p,
        ...heightOf(p.id, { height: tag(f, 'height'), levels: tag(f, 'building:levels') }, fix?.height, satelliteFloors(heights, BOUNDS, p.outer)),
        color: wallColor(p.id),
        ...(name ? { name } : {}),
      };
    }),
  );

  const streets: Area['streets'] = features.flatMap((f) => {
    const style = STREET[tag(f, 'highway') ?? ''];
    if (!style) return [];
    return clipLine(lineOf(f), BOUNDS).map((line, i) => ({
      id: i ? `${f.id}#${i}` : String(f.id),
      line,
      width: positive(tag(f, 'width')) ?? style.width,
      kind: style.kind,
      ...named(f),
    }));
  });

  // A park with mapped gardens inside is a paved square around those gardens.
  const green = features.filter((f) => GREEN.has(tag(f, 'leisure') ?? tag(f, 'landuse') ?? '')).flatMap(polygonsOf);
  const isSquare = (p: { id: string; outer: Pt[] }) =>
    green.some((g) => g.id !== p.id && ringArea(g.outer) < ringArea(p.outer) && inRing(ringCentroid(g.outer), p.outer));
  const squares = green.filter(isSquare);
  const greens = green.filter((p) => !isSquare(p));

  const coastlines = features.filter((f) => tag(f, 'natural') === 'coastline').map(lineOf);
  const sea = closeSea(coastlines, BOUNDS);
  const coast = coastlines.flatMap((c) => clipLine(c, BOUNDS));
  const rails = features.filter((f) => tag(f, 'railway') && lineOf(f).length);
  const [track, second] = joinTracks(
    rails.filter((f) => tag(f, 'railway') === 'tram').flatMap((f) => clipLine(lineOf(f), BOUNDS)),
  );

  const places: Area['places'] = features.flatMap((f) => {
    const kind = tag(f, 'shop') ?? tag(f, 'amenity') ?? tag(f, 'tourism') ?? tag(f, 'historic')
      ?? (tag(f, 'railway') === 'tram_stop' ? 'tram_stop' : tag(f, 'place'));
    const name = nameOf(f);
    if (!kind || !name || kind === 'archaeological_site') return [];
    const at = f.geometry.type === 'Point' ? project(f.geometry.coordinates) : polygonsOf(f).map((p) => ringCentroid(p.outer))[0];
    if (!at || at[0] < BOUNDS.minX || at[0] > BOUNDS.maxX || at[1] < BOUNDS.minZ || at[1] > BOUNDS.maxZ) return [];
    const id = String(f.id);
    return [{ id, at: overrides.moved?.[id]?.at ?? at, name, kind }];
  });
  places.push(...Object.entries(overrides.places).map(([id, { at, name, kind }]) => ({ id, at, name, kind })));

  const squareNodes = features.filter((f) => tag(f, 'place') === 'square' && f.geometry.type === 'Point');
  const saad = squareNodes.find((f) => nameOf(f)?.includes('سعد زغلول'));
  if (saad?.geometry.type !== 'Point') throw new Error('Saad Zaghloul Square is missing from the export');
  const spawn = project(saad.geometry.coordinates);
  const fromSpawn = (p: Pt) => Math.hypot(p[0] - spawn[0], p[1] - spawn[1]);
  const shore = coast
    .flatMap((c) => c.slice(1).map((p, i) => nearestOnSegment(spawn, c[i]!, p)))
    .toSorted((a, b) => fromSpawn(a) - fromSpawn(b))[0];
  if (!shore) throw new Error('No coastline inside the area');
  const headingDeg = (Math.atan2(shore[0] - spawn[0], spawn[1] - shore[1]) * 180) / Math.PI;

  const open = features.filter((f) => !tag(f, 'building') && (tag(f, 'historic') !== 'archaeological_site' || tag(f, 'leisure')));
  const isCampus = (f: Feature) => CAMPUS.has(tag(f, 'amenity') ?? '') && !tag(f, 'leisure');
  const campus = open.filter(isCampus).flatMap(polygonsOf);
  if (mix?.shops) places.push(...overtureShops(mix.shops, places, insideAny(campus.map((c) => c.outer))).map((p) => ({ ...p, at: overrides.moved?.[p.id]?.at ?? p.at })));
  const openGround = open.filter((f) => !isCampus(f)).flatMap(polygonsOf);
  const corridors = [
    ...streets.map((s) => ({ line: s.line, halfWidth: s.width / 2 + 1 })),
    ...rails.flatMap((f) =>
      clipLine(lineOf(f), BOUNDS).map((line) => ({ line, halfWidth: tag(f, 'railway') === 'tram' ? TRAM_HALF : RAIL_HALF })),
    ),
  ];
  const keep: KeepClear = {
    bounds: BOUNDS,
    rings: [...buildings, ...openGround, ...Object.values(overrides.yards ?? {})].map((p) => p.outer),
    corridors,
    points: squareNodes.flatMap((f) => (f.geometry.type === 'Point' ? [{ at: project(f.geometry.coordinates), radius: 20 }] : [])),
    sea,
    coast,
  };
  const frontage = streets.filter((s) => s.kind !== 'foot' || s.width > 2.5);
  const around = (more: { outer: Pt[] }[]): KeepClear => ({ ...keep, rings: [...keep.rings, ...more.map((b) => b.outer)] });
  const invented = fillBuildings(frontage, around(campus));
  const pinned = invented.filter((b) => mix?.pinned.has(b.id));
  const lost = [...(mix?.pinned ?? [])].filter((id) => !pinned.some((b) => b.id === id));
  if (lost.length) throw new Error(`Generated buildings with their own fronts are gone: ${lost.join(', ')}`);
  // Many of Google's outlines are smaller than the three cells of the height map that other buildings need.
  const traced = mix ? placeOutlines(mix.outlines, around(pinned), (ring) => satelliteFloors(heights, BOUNDS, ring, 1)).placed : [];
  const rest = mix ? fillBuildings(frontage, around([...campus, ...pinned, ...traced])) : invented;
  const filler: Area['buildings'] = [
    ...[...pinned, ...rest].map((b) => ({
      ...b, ...heightOf(b.id, {}, overrides.buildings[b.id]?.height, satelliteFloors(heights, BOUNDS, b.outer)),
    })),
    ...traced.map(({ id, outer, floors }) => ({
      id, outer, holes: [], color: wallColor(id), ...heightOf(id, {}, overrides.buildings[id]?.height, floors),
    })),
  ];
  const allBuildings = [...buildings, ...filler];
  const inParks = placeTrees(greens.map((g) => g.outer), streets.filter((s) => s.width === STREET.trunk!.width), {
    ...keep,
    rings: allBuildings.map((b) => b.outer),
    points: [{ at: spawn, radius: 3 }],
  });
  // Car parks, clinics and theaters stay as they are.
  const yards = open.filter((f) => ['university', 'school'].includes(tag(f, 'amenity') ?? '') && isCampus(f)).flatMap(polygonsOf).map((p) => p.outer);
  const stairs = stairsAt({ buildings: allBuildings });
  const trees = [...inParks, ...placeYardTrees(yards, streets, {
    ...keep,
    rings: [...allBuildings, ...greens, ...squares].map((b) => b.outer),
    // The Faculty of Medicine's gate and round tower stay in view.
    points: [{ at: GATE.at, radius: 14 }, ...(stairs ? [{ at: stairs, radius: 8 }] : [])],
  }, inParks)];

  const shape = <T extends { outer: Pt[]; holes: Pt[][] }>(p: T): T => ({
    ...p, outer: roundAll(p.outer), holes: p.holes.map(roundAll),
  });
  const blocked = allBuildings.find((b) => inRing(spawn, b.outer) || distToLine(spawn, [...b.outer, b.outer[0]!]) < 2);
  if (blocked) throw new Error(`Spawn is blocked by ${blocked.id}`);

  return areaSchema.parse({
    version: 1,
    bounds: { minX: round(BOUNDS.minX), maxX: round(BOUNDS.maxX), minZ: round(BOUNDS.minZ), maxZ: round(BOUNDS.maxZ) },
    spawn: { at: roundPt(spawn), headingDeg: round((headingDeg + 360) % 360) % 360 },
    buildings: allBuildings.map((b) => ({ ...shape(b), height: round(b.height) })),
    streets: streets.map((s) => ({ ...s, line: roundAll(s.line) })),
    greens: greens.map(shape),
    squares: squares.map(shape),
    sea: sea.map(roundAll),
    tram: track ? { line: roundAll(track), second: second ? roundAll(second) : null } : null,
    trees: roundAll(trees),
    places: places.map((p) => ({ ...p, at: roundPt(p.at) })),
  });
}
