export type Spot = [x: number, y: number, z: number];
export type Pair = { scan: Spot; map: Spot };
export type Placement = { position: Spot; /** x, y, z, w */ rotation: [number, number, number, number]; scale: number };
export type Fit = Placement & {
  /** How far each point ends up from its place on the map, in meters. */
  errors: number[];
  average: number;
  /** The points fit clearly better when the scan is mirrored, so its left and right are swapped. */
  mirrored: boolean;
};

/** The most the points may be off on average, in meters. */
export const MAX_AVERAGE = 0.3;

const sub = (a: Spot, b: Spot): Spot => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Spot, b: Spot) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Spot, b: Spot): Spot => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const middle = (points: readonly Spot[]) =>
  points.reduce<Spot>((m, p) => [m[0] + p[0] / points.length, m[1] + p[1] / points.length, m[2] + p[2] / points.length], [0, 0, 0]);

function turned([x, y, z, w]: Placement['rotation'], p: Spot): Spot {
  const t = cross([x, y, z], p);
  const u = cross([x, y, z], t);
  return [p[0] + 2 * (w * t[0] + u[0]), p[1] + 2 * (w * t[1] + u[1]), p[2] + 2 * (w * t[2] + u[2])];
}

/** Where a point of the scan lands on the map. */
export function placed({ position, rotation, scale }: Placement, p: Spot): Spot {
  const [x, y, z] = turned(rotation, p);
  return [x * scale + position[0], y * scale + position[1], z * scale + position[2]];
}

/** The direction a symmetric table of numbers stretches the most, found with Jacobi rotations. */
function mainDirection(table: number[][]): number[] {
  const n = table.length;
  const a = table.map((row) => [...row]);
  const v = a.map((_, i) => a.map((__, j) => (i === j ? 1 : 0)));
  const size = Math.hypot(...a.flat());
  for (let sweep = 0; sweep < 50; sweep++) {
    const rest = a.flatMap((row, i) => row.filter((_, j) => j > i));
    if (Math.hypot(...rest) <= size * 1e-15) break;
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        const angle = Math.atan2(2 * a[p]![q]!, a[q]![q]! - a[p]![p]!) / 2;
        const [c, s] = [Math.cos(angle), Math.sin(angle)];
        for (const row of [...a, ...v]) [row[p], row[q]] = [c * row[p]! - s * row[q]!, s * row[p]! + c * row[q]!];
        const [up, uq] = [a[p]!, a[q]!];
        a[p] = up.map((k, j) => c * k - s * uq[j]!);
        a[q] = up.map((k, j) => s * k + c * uq[j]!);
      }
    }
  }
  const best = a.reduce((b, row, i) => (row[i]! > a[b]![b]! ? i : b), 0);
  return v.map((row) => row[best]!);
}

/** True when the points are nearly on one line, so the scan could still turn around it. */
function onOneLine(points: readonly Spot[]): boolean {
  const all = points.flatMap((a) => points.map((b) => sub(b, a)));
  const long = all.reduce((best, d) => (dot(d, d) > dot(best, best) ? d : best));
  const length = Math.hypot(...long);
  return length === 0 || Math.max(...all.map((d) => Math.hypot(...cross(d, long)) / length)) < length * 0.02;
}

function solve(pairs: readonly Pair[]): Omit<Fit, 'mirrored'> {
  const [from, to] = [middle(pairs.map((p) => p.scan)), middle(pairs.map((p) => p.map))];
  const spots = pairs.map((p) => ({ a: sub(p.scan, from), b: sub(p.map, to) }));
  // Horn, "Closed-form solution of absolute orientation using unit quaternions", 1987.
  const s = (i: number, j: number) => spots.reduce((sum, { a, b }) => sum + a[i]! * b[j]!, 0);
  const [xx, xy, xz, yx, yy, yz, zx, zy, zz] = [s(0, 0), s(0, 1), s(0, 2), s(1, 0), s(1, 1), s(1, 2), s(2, 0), s(2, 1), s(2, 2)];
  const [w = 1, x = 0, y = 0, z = 0] = mainDirection([
    [xx + yy + zz, yz - zy, zx - xz, xy - yx],
    [yz - zy, xx - yy - zz, xy + yx, zx + xz],
    [zx - xz, xy + yx, yy - xx - zz, yz + zy],
    [xy - yx, zx + xz, yz + zy, zz - xx - yy],
  ]);
  const rotation: Placement['rotation'] = [x, y, z, w];
  const scale = spots.reduce((sum, { a, b }) => sum + dot(turned(rotation, a), b), 0) / spots.reduce((sum, { a }) => sum + dot(a, a), 0);
  const moved = turned(rotation, from);
  const position = sub(to, [moved[0] * scale, moved[1] * scale, moved[2] * scale]);
  const errors = pairs.map((p) => Math.hypot(...sub(placed({ position, rotation, scale }, p.scan), p.map)));
  return { position, rotation, scale, errors, average: errors.reduce((sum, e) => sum + e, 0) / errors.length };
}

/** The one position, rotation and size that brings the scan's points closest to their places on the map. */
export function align(pairs: readonly Pair[]): Fit {
  if (pairs.length < 4) throw new Error(`Placing a scan needs at least 4 points, and there are ${pairs.length}.`);
  if (onOneLine(pairs.map((p) => p.scan)) || onOneLine(pairs.map((p) => p.map))) throw new Error('The points are all on one line. Add one that is higher up or farther out.');
  const fit = solve(pairs);
  if (!(fit.scale > 0)) throw new Error('The points in the scan do not match the ones on the map at all. Check their order.');
  const flipped = solve(pairs.map(({ scan: [x, y, z], map }) => ({ scan: [-x, y, z], map })));
  return { ...fit, mirrored: fit.average > MAX_AVERAGE && flipped.average < fit.average / 3 };
}

/** The point whose removal helps the most, by its place in the list. It takes 5 points to tell. */
export function oddOneOut(pairs: readonly Pair[]): number | null {
  if (pairs.length < 5) return null;
  const without = pairs.map((_, i) => {
    const rest = pairs.filter((__, j) => j !== i);
    return onOneLine(rest.map((p) => p.scan)) ? Infinity : solve(rest).average;
  });
  return without.indexOf(Math.min(...without));
}
