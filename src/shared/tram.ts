import { distToLine, nearestOnSegment, type Pt } from './geometry.ts';
import type { Area } from './schema.ts';

/** The tram's tracks: the one it runs on, then the one beside it. */
export const tramTracks = ({ tram }: Pick<Area, 'tram'>): Pt[][] =>
  tram ? [tram.line, ...(tram.second ? [tram.second] : [])] : [];

/** How far a drawn track may leave the line in OSM. */
export const TRACK_SLACK = 0.3;
const CURVE_STEPS = 8;

/** The line with a curve instead of each corner, as rails can't turn on the spot. It stays within `TRACK_SLACK` of the line. */
export function curved(line: readonly Pt[]): Pt[] {
  const toward = (a: Pt, b: Pt, d: number): Pt => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [a[0] + ((b[0] - a[0]) / length) * d, a[1] + ((b[1] - a[1]) / length) * d];
  };
  return line.flatMap((p, i): Pt[] => {
    const [a, b] = [line[i - 1], line[i + 1]];
    if (!a || !b) return [p];
    const [u, v] = [toward([0, 0], [p[0] - a[0], p[1] - a[1]], 1), toward([0, 0], [b[0] - p[0], b[1] - p[1]], 1)];
    // Half the sine of half the turn: how far the middle of the curve is from the corner, for each meter that it starts before it.
    const cut = Math.hypot(v[0] - u[0], v[1] - u[1]) / 4;
    if (cut < 0.001) return [p];
    const start = Math.min((TRACK_SLACK * 0.95) / cut, Math.hypot(p[0] - a[0], p[1] - a[1]) * 0.49, Math.hypot(b[0] - p[0], b[1] - p[1]) * 0.49);
    const [from, to] = [toward(p, a, start), toward(p, b, start)];
    return Array.from({ length: CURVE_STEPS + 1 }, (_, k): Pt => {
      const t = k / CURVE_STEPS;
      const [x, y, z] = [(1 - t) ** 2, 2 * t * (1 - t), t ** 2];
      return [from[0] * x + p[0] * y + to[0] * z, from[1] * x + p[1] * y + to[1] * z];
    });
  });
}

/** Tracks closer to each other than this lie in one bed. */
export const ONE_BED = 5;
/** Says whether a point lies between two tracks that share a bed. `near` gives the pieces of track around a point. */
export const betweenTracks = (p: Pt, near: readonly { of: object; a: Pt; b: Pt }[]): boolean => {
  const closest = new Map<object, { to: Pt; gap: number }>();
  for (const { of, a, b } of near) {
    const q = nearestOnSegment(p, a, b);
    const to: Pt = [q[0] - p[0], q[1] - p[1]];
    const gap = Math.hypot(...to);
    if (gap < (closest.get(of)?.gap ?? Infinity)) closest.set(of, { to, gap });
  }
  const [one, two] = [...closest.values()];
  return Boolean(one && two) && one!.gap + two!.gap < ONE_BED && one!.to[0] * two!.to[0] + one!.to[1] * two!.to[1] < 0;
};

/** Meters from the nearest track, or Infinity without a tram. */
export const distToTram = (p: Pt, area: Pick<Area, 'tram'>): number =>
  Math.min(...tramTracks(area).map((line) => distToLine(p, line)));
