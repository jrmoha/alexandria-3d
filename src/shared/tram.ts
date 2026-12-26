import { distToLine, type Pt } from './geometry.ts';
import type { Area } from './schema.ts';

/** The tram's tracks: the one it runs on, then the one beside it. */
export const tramTracks = ({ tram }: Pick<Area, 'tram'>): Pt[][] =>
  tram ? [tram.line, ...(tram.second ? [tram.second] : [])] : [];

/** Meters from the nearest track, or Infinity without a tram. */
export const distToTram = (p: Pt, area: Pick<Area, 'tram'>): number =>
  Math.min(...tramTracks(area).map((line) => distToLine(p, line)));
