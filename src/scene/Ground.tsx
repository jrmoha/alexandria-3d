import { useMemo } from 'react';
import type { Area } from '../shared/schema.ts';
import { COLORS } from './colors.ts';
import { flatGeometry, triangulate } from './geometry/flat.ts';
import { extendSea } from './geometry/horizon.ts';

const REACH = 2000;

/** Land, sea, squares and gardens. Heights differ slightly so the layers don't flicker. */
export function Ground({ area }: { area: Area }) {
  const layers = useMemo(
    () => ({
      sea: flatGeometry(
        area.sea.flatMap((ring) => triangulate({ outer: extendSea(ring, area.bounds, REACH), holes: [] })),
      ),
      squares: flatGeometry(area.squares.flatMap(triangulate)),
      greens: flatGeometry(area.greens.flatMap(triangulate)),
    }),
    [area],
  );
  return (
    <>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[REACH * 2, REACH * 2]} />
        <meshLambertMaterial color={COLORS.land} />
      </mesh>
      <mesh geometry={layers.sea} position-y={0.02}>
        <meshLambertMaterial color={COLORS.sea} />
      </mesh>
      <mesh geometry={layers.squares} position-y={0.02}>
        <meshLambertMaterial color={COLORS.square} />
      </mesh>
      <mesh geometry={layers.greens} position-y={0.06}>
        <meshLambertMaterial color={COLORS.green} />
      </mesh>
    </>
  );
}
