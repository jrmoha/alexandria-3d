import { useMemo } from 'react';
import { Float32BufferAttribute } from 'three';
import type { Area } from '../shared/schema.ts';
import { flatGeometry, triangulate } from './geometry/flat.ts';
import { extendSea, waveGrid } from './geometry/horizon.ts';
import { REACH } from './Ground.tsx';
import { waterMaterial } from './waterMaterial.ts';

const flat = waterMaterial(false);
const waves = waterMaterial(true);

/** Moving waves near the city, and a flat sheet underneath that reaches the horizon. */
export function Sea({ area }: { area: Area }) {
  const { sheet, near } = useMemo(() => {
    const grids = area.sea.map((ring) => waveGrid(ring, area.bounds));
    const geometry = flatGeometry(grids.flatMap((g) => g.points));
    geometry.setAttribute('calm', new Float32BufferAttribute(grids.flatMap((g) => g.calm), 1));
    return {
      near: geometry,
      sheet: flatGeometry(
        area.sea.flatMap((ring) => triangulate({ outer: extendSea(ring, area.bounds, REACH), holes: [] })),
      ),
    };
  }, [area]);
  return (
    <>
      <mesh geometry={sheet} position-y={0.02} material={flat} />
      <mesh geometry={near} position-y={0.03} material={waves} />
    </>
  );
}
