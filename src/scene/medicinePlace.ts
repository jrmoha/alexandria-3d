import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';

/** The faculty's main block, between the two campus roads. */
export const FACULTY = 'way/1138756356';
/** The name hangs over the gate, so it gets no sign on a wall. */
export const FACULTY_PLACE = 'photo/medicine';

/** The gate on the campus road (`node/8428401438` in OSM), looking at Khartoum Square. raml.json has no field for gates. */
export const GATE = { at: [718.6, -164.6] as Pt, turn: Math.atan2(0.84, 0.54) };
/** Meters from the middle of the road: the open way, the pillars, the guard's booth, and the brick wall to the right. */
export const GATE_PARTS = { open: 2.7, pillar: 1.2, booth: [-7, -4.4], wall: [4.6, 11.5] } as const;
export const STAIRS = { radius: 3.2, along: 7, out: 0.5 } as const;

/** The round stair tower on the south wall of the main block, near the corner toward the square. */
export function stairsAt(area: Pick<Area, 'buildings'>): Pt | null {
  const ring = area.buildings.find((b) => b.id === FACULTY)?.outer;
  if (!ring) return null;
  const i = ring.reduce((m, p, k) => (p[1] > ring[m]![1] ? k : m), 0);
  const corner = ring[i]!;
  // Of the two walls at the southern corner, the one that leads away from the square.
  const next = [ring.at(i - 1)!, ring[(i + 1) % ring.length]!].toSorted((a, b) => a[0] - b[0])[0]!;
  const length = Math.hypot(next[0] - corner[0], next[1] - corner[1]);
  const [x, z] = [(next[0] - corner[0]) / length, (next[1] - corner[1]) / length];
  return [corner[0] + x * STAIRS.along + z * STAIRS.out, corner[1] + z * STAIRS.along - x * STAIRS.out];
}

/** What the player walks around, besides the walls. */
export function medicineOutlines(area: Pick<Area, 'buildings'>): Pt[][] {
  const [c, s] = [Math.cos(GATE.turn), Math.sin(GATE.turn)];
  const box = (left: number, right: number, back: number, front: number): Pt[] =>
    ([[left, back], [right, back], [right, front], [left, front]] as Pt[]).map(([x, z]) => [GATE.at[0] + x * c + z * s, GATE.at[1] - x * s + z * c]);
  const { open, pillar, booth, wall } = GATE_PARTS;
  const tower = stairsAt(area);
  return [
    box(-open - pillar, -open, -1.4, 1.8), box(open, open + pillar, -1.4, 1.8), box(booth[0], booth[1], -1, 1.6), box(wall[0], wall[1], -0.2, 0.2),
    ...(tower ? [Array.from({ length: 16 }, (_, i): Pt => [tower[0] + Math.cos((i / 8) * Math.PI) * STAIRS.radius, tower[1] + Math.sin((i / 8) * Math.PI) * STAIRS.radius])] : []),
  ];
}
