import { distToLine, inRing, nearBox, type Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { distToTram } from '../shared/tram.ts';

const SPACING = 25;
const MIN_GAP = 14;

const done = new WeakMap<Area, Pt[]>();

/** Street lamps by rule: along the main streets, on alternating sides. OSM has none here. Worked out once per map. */
export function lampPositions(area: Area): Pt[] {
  const known = done.get(area) ?? place(area);
  done.set(area, known);
  return known;
}

function place(area: Area): Pt[] {
  const lamps: Pt[] = [];
  const { minX, maxX, minZ, maxZ } = area.bounds;
  const walls = area.buildings.map((b) => ({ ring: [...b.outer, b.outer[0]!], near: nearBox(b.outer, 0.5) }));
  const free = (p: Pt) =>
    p[0] > minX && p[0] < maxX && p[1] > minZ && p[1] < maxZ &&
    lamps.every((l) => Math.hypot(l[0] - p[0], l[1] - p[1]) > MIN_GAP) &&
    !area.sea.some((s) => inRing(p, s)) &&
    area.streets.every((s) => distToLine(p, s.line) > s.width / 2 + 0.2) &&
    walls.every((w) => !w.near(p) || (!inRing(p, w.ring) && distToLine(p, w.ring) > 0.4)) &&
    distToTram(p, area) > 2;

  const main = area.streets.filter((s) => s.kind === 'major' || (s.kind === 'minor' && s.width >= 7));
  for (const { line, width } of main) {
    let next = SPACING / 2;
    let side = 1;
    for (let i = 1; i < line.length; i++) {
      const [a, b] = [line[i - 1]!, line[i]!];
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      for (; next < length; next += SPACING) {
        const out = width / 2 + 0.6;
        const at = (s: number): Pt => [a[0] + ux * next - uz * out * s, a[1] + uz * next + ux * out * s];
        const spot = [at(side), at(-side)].find(free);
        if (spot) lamps.push(spot);
        side = -side;
      }
      next -= length;
    }
  }
  return lamps;
}
