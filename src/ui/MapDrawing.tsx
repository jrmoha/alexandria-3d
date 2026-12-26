import { memo, useEffect, useRef } from 'react';
import { COLORS } from '../scene/colors.ts';
import type { Pt } from '../shared/geometry.ts';
import type { Area } from '../shared/schema.ts';
import { tramTracks } from '../shared/tram.ts';
import { arrowTransform, pose } from '../state/pose.ts';

const path = (rings: Pt[][], close = true) =>
  rings.map((r) => `M${r.map((p) => p.join(' ')).join('L')}${close ? 'Z' : ''}`).join('');
const outers = (shapes: { outer: Pt[] }[]) => path(shapes.map((s) => s.outer));

export const viewBox = ({ bounds: { minX, maxX, minZ, maxZ } }: Area) => `${minX} ${minZ} ${maxX - minX} ${maxZ - minZ}`;

/** Everything on the map that stays the same. North is up. */
export const MapDrawing = memo(function MapDrawing({ area }: { area: Area }) {
  return (
    <>
      <path d={path(area.sea)} fill={COLORS.sea} />
      <path d={outers(area.squares)} fill={COLORS.square} />
      <path d={outers(area.greens)} fill={COLORS.green} />
      {(['foot', 'minor', 'major'] as const).map((kind) => (
        <g key={kind} fill="none" stroke={kind === 'foot' ? '#efe6d0' : '#ffffff'}>
          {area.streets.filter((s) => s.kind === kind).map((s) => (
            <path key={s.id} d={path([s.line], false)} strokeWidth={s.width} />
          ))}
        </g>
      ))}
      <path d={outers(area.buildings)} fill="#a8896a" />
      {area.tram && <path d={path(tramTracks(area), false)} fill="none" stroke="#2464a8" strokeWidth={3} />}
    </>
  );
});

/** The player on the map. It is moved directly, without React. */
export function Arrow({ scale = 1 }: { scale?: number }) {
  const arrow = useRef<SVGGElement>(null);
  useEffect(() => {
    let frame = 0;
    let shown = '';
    const update = () => {
      const next = arrowTransform(pose);
      if (next !== shown) arrow.current?.setAttribute('transform', next);
      shown = next;
      frame = requestAnimationFrame(update);
    };
    update();
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <g ref={arrow}>
      <path d="M0 -20L13 14L0 7L-13 14Z" transform={`scale(${scale})`} fill="#d0021b" stroke="#fff" strokeWidth={3} strokeLinejoin="round" />
    </g>
  );
}
