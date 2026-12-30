import { shade } from '../../shared/facades.ts';
import type { Box } from '../details.ts';
import type { Part } from './front.ts';
import type { Piece, PieceKind } from './street.ts';

const IRON = 0x2b2f2e;
const STEEL = 0x8d9092;
const PLASTIC = 0xd9d9d2;

/** One box of a piece: its middle and size in the piece's own space, as in scripts/kit/parts.py. */
type Bit = { at: Piece['at']; size: Box['size']; color?: number; dim?: number };

const ironBalcony = (wide: number): Bit[] => [
  { at: [0, -0.075, 0.5], size: [wide, 0.15, 1] },
  ...[0.05, 0.76, 0.93].map((up): Bit => ({ at: [0, up, 0.95], size: [wide, 0.04, 0.04], color: IRON })),
  ...[-1, 1].flatMap((side): Bit[] => [
    { at: [side * (wide / 2 - 0.05), 0.93, 0.5], size: [0.04, 0.04, 0.9], color: IRON },
    { at: [side * (wide / 2 - 0.05), 0.47, 0.95], size: [0.04, 0.95, 0.04], color: IRON },
    { at: [side * (wide / 2 - 0.25), -0.45, 0.25], size: [0.18, 0.6, 0.5] },
  ]),
];
const stoneBalcony = (wide: number, deep: number): Bit[] => [
  { at: [0, -0.06, deep / 2], size: [wide, 0.12, deep] },
  // The balusters, half in shade.
  { at: [0, 0.4, deep - 0.08], size: [wide - 0.1, 0.66, 0.08], dim: 0.6 },
  { at: [0, 0.8, deep - 0.08], size: [wide, 0.12, 0.2] },
  ...[-1, 1].map((side): Bit => ({ at: [side * (wide / 2 - 0.3), -0.34, deep * 0.3], size: [0.2, 0.44, deep * 0.6] })),
];
const leaf = (x: number, wide: number, deep = 0.05): Bit => ({ at: [x, 1.1, deep / 2 + 0.03], size: [wide, 2.2, deep], dim: 0.9 });
/** A ledge, and the panel between it and the window. */
const head = (up: number, high = 0.2): Bit[] => [{ at: [0, up, 0.12], size: [1.85, high, 0.24] }, { at: [0, up / 2, 0.02], size: [1.4, up, 0.04] }];
const cornice: Bit[] = [{ at: [0, 0.4, 0.23], size: [1, 0.2, 0.46] }, { at: [0, 0.2, 0.09], size: [1, 0.2, 0.18] }];

const BITS: Record<PieceKind, Bit[]> = {
  'iron-balcony/long': ironBalcony(9.6),
  'iron-balcony/short': ironBalcony(7.5),
  'iron-balcony/single': ironBalcony(2.8),
  'stone-balcony/curved': stoneBalcony(1.7, 0.6),
  'stone-balcony/straight': stoneBalcony(3, 0.85),
  'shutters/closed': [leaf(0, 1.25)],
  'shutters/folding-closed': [leaf(0, 1.25)],
  // A piece's own right is the closed half.
  'shutters/half-open': [leaf(0.31, 0.62), leaf(-0.94, 0.62)],
  'shutters/open': [leaf(0.94, 0.62), leaf(-0.94, 0.62)],
  'shutters/folding-open': [leaf(0.63, 0.12, 0.3), leaf(-0.63, 0.12, 0.3)],
  'arch-head/plain': head(0.65, 0.5),
  'flat-head/plain': head(0.5),
  'triangle-head/plain': head(0.2),
  'cornice/plain': cornice,
  'cornice/blocks': cornice,
  'door/plain': [{ at: [0, 1.4, 0.05], size: [1.6, 2.8, 0.1] }],
  'shopfront/no-sign': [{ at: [0, 1.3, 0.04], size: [3.5, 2.6, 0.05] }, { at: [0, 2.76, 0.12], size: [3.66, 0.32, 0.24], color: STEEL }],
  'air-conditioner/outdoor': [{ at: [0, 0.35, 0.2], size: [0.8, 0.6, 0.3], color: PLASTIC }],
  'air-conditioner/window': [{ at: [0, 0.22, 0.25], size: [0.65, 0.45, 0.5], color: PLASTIC }],
};

/** Where a point of a piece is on the map. */
const placeOf = ({ at, scale, turn }: Piece, point: Piece['at']): Piece['at'] => {
  const [x, y, z] = [point[0] * scale[0], point[1] * scale[1], point[2] * scale[2]];
  return [at[0] + x * Math.cos(turn) + z * Math.sin(turn), at[1] + y, at[2] - x * Math.sin(turn) + z * Math.cos(turn)];
};

/** Plain boxes in the place of a piece, for as long as the files of the kit aren't loaded. */
export function standIn(piece: Piece): Box[] {
  const { kind, scale, turn, color } = piece;
  return BITS[kind].map((bit) => ({
    at: placeOf(piece, bit.at),
    size: [bit.size[0] * scale[0], bit.size[1] * scale[1], bit.size[2] * scale[2]],
    turn, color: bit.color ?? shade(color, bit.dim ?? 1),
  }));
}

/** How wide the balconies are, and how far out their rail stands. */
const RAILS: Partial<Record<PieceKind, { wide: number; out: number }>> = {
  'iron-balcony/long': { wide: 9.6, out: 0.95 }, 'iron-balcony/short': { wide: 7.5, out: 0.95 }, 'iron-balcony/single': { wide: 2.8, out: 0.95 },
  'stone-balcony/curved': { wide: 1.7, out: 0.54 }, 'stone-balcony/straight': { wide: 3, out: 0.79 },
};
/** Nearly flat against the wall. */
const AJAR = 0.12;
/** For each shutter, how its two leaves turn around their hinges. */
const LEAVES: Partial<Record<PieceKind, [left: number, right: number]>> = {
  'shutters/closed': [0, Math.PI], 'shutters/folding-closed': [0, Math.PI], 'shutters/half-open': [AJAR - Math.PI, Math.PI], 'shutters/open': [AJAR - Math.PI, -AJAR],
};

/** The map's older railings and slatted leaves in front of those boxes. Like all small parts, they are only drawn nearby. */
export function oldParts(piece: Piece): Part[] {
  const { kind, scale, turn, color } = piece;
  const rail = RAILS[kind];
  if (rail) {
    const iron = kind.startsWith('iron');
    const panels = Math.round(rail.wide);
    const panel = (at: Piece['at'], wide: number, spin: number): Part => ({
      kind: iron ? 'iron' : 'balusters', at: placeOf(piece, at), scale: [wide, iron ? 0.95 : 0.85, 1], turn: turn + spin, color: iron ? IRON : color,
    });
    return [
      ...Array.from({ length: panels }, (_, k) => panel([((k + 0.5) / panels - 0.5) * rail.wide, 0, rail.out], (rail.wide * scale[0]) / panels, 0)),
      ...[-1, 1].map((side) => panel([side * (rail.wide / 2 - 0.05), 0, rail.out / 2], rail.out, Math.PI / 2)),
    ];
  }
  return (LEAVES[kind] ?? []).map((spin, i) => ({
    kind: 'leaf', at: placeOf(piece, [i ? 0.625 : -0.625, 0, 0.1]), scale: [0.625 * scale[0], 2.2 * scale[1], 1], turn: turn + spin, color,
  }));
}
