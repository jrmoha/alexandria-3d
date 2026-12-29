import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { distToTram } from '../shared/tram.ts';
import type { Paint } from './pavement.ts';
import { sidewalks } from './sidewalks.ts';

/** A line shorter than this looks like a mistake. */
const SHORT = 2.5;

/** The white line beside the curbs of main streets. It bends with the curb, and goes round a corner only into another main street. */
export function edgeLines(area: Area): Paint[] {
  return sidewalks(area).edges.flatMap((edge) => {
    const lines: Pt[][] = [[]];
    for (const p of edge) {
      if (distToTram(p, area) >= 1.8) lines.at(-1)!.push(p);
      else if (lines.at(-1)!.length) lines.push([]);
    }
    return lines.flatMap((line) => {
      const pieces = line.slice(1).flatMap((b, i): Paint[] => {
        const a = line[i]!;
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (length < 0.001) return [];
        return [{ at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dir: [(b[0] - a[0]) / length, (b[1] - a[1]) / length], length: length + 0.02, width: 0.12 }];
      });
      return pieces.reduce((sum, p) => sum + p.length, 0) < SHORT ? [] : pieces;
    });
  });
}
