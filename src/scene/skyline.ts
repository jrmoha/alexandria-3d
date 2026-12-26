import { type Facades, facadeOf } from '../shared/facades.ts';
import { distToLine, distToSegment, inRing, type Pt } from '../shared/geometry.ts';
import { pick } from '../shared/hash.ts';
import type { Area } from '../shared/schema.ts';
import { distToTram } from '../shared/tram.ts';
import type { Dressed } from './geometry/buildings.ts';
import { extendSea } from './geometry/horizon.ts';

const STEP = 31;
/** The haze hides everything farther away than this. */
const FAR = 620;
const ROAD_ON = 520;
const COLORS = [0xe8d9b8, 0xdcc79c, 0xd6b98c, 0xcfb594, 0xc9b79c, 0xd9d6cc];
const NONE: Facades = {};

/** Roads that leave the map, carried on in a straight line. */
export function roadsOnward(area: Area): { line: [Pt, Pt]; width: number }[] {
  const { minX, maxX, minZ, maxZ } = area.bounds;
  const atEdge = ([x, z]: Pt) => [x - minX, x - maxX, z - minZ, z - maxZ].some((d) => Math.abs(d) < 0.05);
  const seas = area.sea.map((ring) => extendSea(ring, area.bounds, ROAD_ON * 2));
  return area.streets.filter((s) => s.kind !== 'foot').flatMap((s) =>
    [s.line, s.line.toReversed()].flatMap((line) => {
      const [before, end] = [line.at(-2)!, line.at(-1)!];
      if (!atEdge(end)) return [];
      const length = Math.hypot(end[0] - before[0], end[1] - before[1]);
      const at = (d: number): Pt => [end[0] + ((end[0] - before[0]) / length) * d, end[1] + ((end[1] - before[1]) / length) * d];
      // Roads that would run into the sea stop at the shore.
      let reach = 0;
      while (reach < ROAD_ON && !seas.some((r) => inRing(at(reach + 20), r))) reach += 20;
      return reach ? [{ line: [end, at(reach)] as [Pt, Pt], width: s.width }] : [];
    }));
}

/**
 * Made-up buildings outside the map, so streets don't end in empty land. You can't walk there.
 * They are decoration only, and are not in raml.json.
 */
export function skyline(area: Area): Dressed[] {
  const { minX, maxX, minZ, maxZ } = area.bounds;
  const seas = area.sea.map((ring) => extendSea(ring, area.bounds, FAR * 2));
  const roads = roadsOnward(area);
  const found: Dressed[] = [];
  for (let gx = Math.floor((minX - FAR) / STEP); gx * STEP < maxX + FAR; gx++) {
    for (let gz = Math.floor((minZ - FAR) / STEP); gz * STEP < maxZ + FAR; gz++) {
      const id = `sky/${gx}/${gz}`;
      const [w, d] = [pick(id, 'w', 18, 27) / 2, pick(id, 'd', 18, 27) / 2];
      const x = gx * STEP + pick(id, 'x', -2, 2);
      const z = gz * STEP + pick(id, 'z', -2, 2);
      const outX = Math.max(minX - x, x - maxX) - w;
      const outZ = Math.max(minZ - z, z - maxZ) - d;
      const away = Math.max(outX, outZ);
      if (away < 3 || away > FAR || pick(id, 'empty', 0, 99) < 7) continue;
      const outer: Pt[] = [[x - w, z - d], [x + w, z - d], [x + w, z + d], [x - w, z + d]];
      const reach = Math.hypot(w, d);
      const shore = Math.min(...seas.map((r) => distToLine([x, z], [...r, r[0]!])));
      if (seas.some((r) => inRing([x, z], r)) || shore < reach + 30) continue;
      if (roads.some((r) => distToSegment([x, z], ...r.line) < reach + r.width / 2 + 1)) continue;
      if (distToTram([x, z], area) < reach + 4) continue;
      // Tall blocks stand by the sea and farther out. Nearby they stay low, like the streets inside.
      const floors = shore < 90 ? pick(id, 'floors', 7, 14) : pick(id, 'floors', 4, away > 150 ? 12 : 6);
      const building = {
        id, outer, holes: [], height: floors * 3.6, heightSource: 'generated' as const, color: COLORS[pick(id, 'color', 0, COLORS.length - 1)]!,
      };
      found.push({ building, facade: { ...facadeOf(building, NONE), ground: 'windows' } });
    }
  }
  return found;
}
