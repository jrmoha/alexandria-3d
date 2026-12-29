import { BufferGeometry, Color, Float32BufferAttribute } from 'three';
import { clipRing } from '../shared/clip.ts';
import { distToSegment, distToLine, inRing, insideAny, type Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { triangulate } from './geometry/flat.ts';
import { GROUNDS } from './groundsPlace.ts';

const BAY = { wide: 2.5, deep: 4.8, line: 0.12 } as const;
const COLORS = { parking: '#5d5f63', yard: '#8a857b', paint: '#cfcbc0' } as const;
/** Paint lies this far above its ground, so the two don't flicker. */
const PAINT_UP = 0.02;

export type BayLine = { from: Pt; to: Pt };

/** Painted lines between cars along the edges of the car parks. OSM knows the car parks, the lines are decoration. */
export function bayLines(area: Area): BayLine[] {
  const built = insideAny(area.buildings.map((b) => b.outer));
  const lines: BayLine[] = [];
  for (const { kind, outer } of GROUNDS.values()) {
    if (kind !== 'parking') continue;
    const sides = outer.map((a, i) => [a, outer[(i + 1) % outer.length]!] as const);
    for (const [a, b] of sides) {
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dir: Pt = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
      const middle: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const inward = inRing([middle[0] - dir[1] * 0.5, middle[1] + dir[0] * 0.5], outer) ? 1 : -1;
      const at = (along: number, deep: number): Pt => [a[0] + dir[0] * along - dir[1] * deep * inward, a[1] + dir[1] * along + dir[0] * deep * inward];
      const bays = Math.floor(length / BAY.wide);
      const row: BayLine[] = [];
      for (let i = 0; i <= bays; i++) {
        const along = (length - bays * BAY.wide) / 2 + i * BAY.wide;
        const spots = [0.3, BAY.deep / 2, BAY.deep].map((d) => at(along, d));
        // Rows of two sides don't meet in a corner, and nothing is painted on a road, a sidewalk or a building.
        const fits = spots.every((p) => inRing(p, outer) && !built(p)
          && area.streets.every((s) => distToLine(p, s.line) > s.width / 2 + 2)
          && sides.every(([c, d]) => c === a || distToSegment(p, c, d) > BAY.deep + 0.5));
        if (fits) row.push({ from: spots[0]!, to: spots[2]! });
      }
      if (row.length > 2) lines.push(...row);
    }
  }
  return lines;
}

/** Car parks and yards in one shape, with their color on every corner. */
export function groundsGeometry(area: Area): BufferGeometry {
  const [positions, colors]: [number[], number[]] = [[], []];
  const add = (triangles: readonly Pt[], up: number, hex: string) => {
    const { r, g, b } = new Color(hex);
    for (const [x, z] of triangles) {
      positions.push(x, up, z);
      colors.push(r, g, b);
    }
  };
  for (const { kind, outer } of GROUNDS.values()) add(triangulate({ outer: clipRing(outer, area.bounds), holes: [] }), 0, COLORS[kind]);
  for (const { from, to } of bayLines(area)) {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const [x, z] = [(-(to[1] - from[1]) / length) * (BAY.line / 2), ((to[0] - from[0]) / length) * (BAY.line / 2)];
    add(triangulate({ outer: [[from[0] + x, from[1] + z], [to[0] + x, to[1] + z], [to[0] - x, to[1] - z], [from[0] - x, from[1] - z]], holes: [] }), PAINT_UP, COLORS.paint);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(positions.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return geometry;
}
