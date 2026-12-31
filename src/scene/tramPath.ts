import { distToLine, nearestOnSegment, type Pt } from '../shared/geometry.ts';
import type { Strip } from './geometry/flat.ts';

const CRUISE = 7;
const ACCEL = 0.9;
export const STATION_WAIT = 10;
const END_WAIT = 5;

export type Track = { line: Pt[]; at: number[]; length: number };

export function createTrack(line: Pt[]): Track {
  const at = [0];
  for (let i = 1; i < line.length; i++) {
    at.push(at[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
  }
  return { line, at, length: at.at(-1)! };
}

/** The point this many meters along the track. */
export function pointAt({ line, at, length }: Track, distance: number): Pt {
  const d = Math.min(length, Math.max(0, distance));
  let i = 1;
  while (i < line.length - 1 && at[i]! < d) i++;
  const t = (d - at[i - 1]!) / (at[i]! - at[i - 1]! || 1);
  const [a, b] = [line[i - 1]!, line[i]!];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** How far along the track its nearest point to `p` is. */
export function distanceAlong({ line, at }: Track, p: Pt): number {
  let best = { gap: Infinity, d: 0 };
  for (let i = 1; i < line.length; i++) {
    const q = nearestOnSegment(p, line[i - 1]!, line[i]!);
    const gap = Math.hypot(p[0] - q[0], p[1] - q[1]);
    if (gap < best.gap) best = { gap, d: at[i - 1]! + Math.hypot(q[0] - line[i - 1]![0], q[1] - line[i - 1]![1]) };
  }
  return best.d;
}

/** Seconds needed to cover `gap` meters from standstill to standstill. */
function travelTime(gap: number): number {
  const ramp = CRUISE ** 2 / ACCEL;
  return gap >= ramp ? gap / CRUISE + CRUISE / ACCEL : 2 * Math.sqrt(gap / ACCEL);
}

/** Meters covered after `t` seconds, speeding up and slowing down smoothly. */
function progress(gap: number, t: number): number {
  const total = travelTime(gap);
  const speedUp = Math.min(CRUISE / ACCEL, total / 2);
  if (t <= speedUp) return (ACCEL * t * t) / 2;
  if (t >= total - speedUp) return gap - (ACCEL * (total - t) ** 2) / 2;
  return (ACCEL * speedUp ** 2) / 2 + ACCEL * speedUp * (t - speedUp);
}

/** Back and forth between the ends, waiting at the station both ways. */
export function createTimetable(start: number, station: number, end: number) {
  const stops = [
    { at: start, wait: END_WAIT }, { at: station, wait: STATION_WAIT },
    { at: end, wait: END_WAIT }, { at: station, wait: STATION_WAIT },
  ];
  const legs = stops.map(({ at, wait }, i) => {
    const gap = stops[(i + 1) % stops.length]!.at - at;
    return { at, wait, gap, time: wait + travelTime(Math.abs(gap)) };
  });
  const period = legs.reduce((sum, l) => sum + l.time, 0);
  /** Position of the tram's middle along the track. */
  const positionAt = (seconds: number): number => {
    let t = seconds % period;
    for (const leg of legs) {
      if (t < leg.wait) return leg.at;
      if (t < leg.time) return leg.at + Math.sign(leg.gap) * progress(Math.abs(leg.gap), t - leg.wait);
      t -= leg.time;
    }
    return start;
  };
  return { period, positionAt };
}

/** A copy of the line moved sideways, for the rails. */
export function offsetLine(line: readonly Pt[], by: number): Pt[] {
  return line.map((p, i) => {
    const a = line[Math.max(0, i - 1)]!;
    const b = line[Math.min(line.length - 1, i + 1)]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] - ((b[1] - a[1]) / length) * by, p[1] + ((b[0] - a[0]) / length) * by];
  });
}

/** The bed of a track. Where the other track runs so close that both beds would overlap, it ends in the middle between them. `from` is where counting along it starts. */
export function bedOf(line: readonly Pt[], other: readonly Pt[] | undefined, half: number, from = 0): Strip {
  const fine = line.flatMap((b, i): Pt[] => {
    const a = line[i - 1];
    if (!a) return [b];
    const pieces = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
    return Array.from({ length: pieces }, (_, k) => [a[0] + ((b[0] - a[0]) * (k + 1)) / pieces, a[1] + ((b[1] - a[1]) * (k + 1)) / pieces]);
  });
  const [toLeft, toRight] = [offsetLine(fine, 1), offsetLine(fine, -1)];
  const reach = fine.map((p, i): [number, number] => {
    const gap = other ? distToLine(p, other) : Infinity;
    if (gap >= half * 2) return [half, half];
    return distToLine(toLeft[i]!, other!) < distToLine(toRight[i]!, other!) ? [gap / 2, half] : [half, gap / 2];
  });
  const edge = (side: readonly Pt[], k: 0 | 1) => fine.map((p, i): Pt => [p[0] + (side[i]![0] - p[0]) * reach[i]![k], p[1] + (side[i]![1] - p[1]) * reach[i]![k]]);
  return { left: edge(toLeft, 0), right: edge(toRight, 1), at: createTrack(fine).at.map((d) => d + from), reach };
}
