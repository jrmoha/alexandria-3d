import { memo } from 'react';
import type { Area } from '../shared/schema.ts';
import { useMap } from '../state/map.ts';
import { Arrow, MapDrawing, viewBox } from './MapDrawing.tsx';

/** The small map in the corner. A click opens the large one. */
export const Minimap = memo(function Minimap({ area }: { area: Area }) {
  const setOpen = useMap((s) => s.setOpen);
  return (
    <button type="button" className="minimap" aria-label="Open the large map" title="Open the large map (M)" onClick={() => setOpen(true)}>
      <svg viewBox={viewBox(area)} aria-hidden="true">
        <MapDrawing area={area} />
        <Arrow />
      </svg>
    </button>
  );
});
