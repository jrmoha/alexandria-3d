import { useMemo } from 'react';
import type { Area } from '../shared/schema.ts';
import { COLORS } from './colors.ts';
import { flatGeometry, triangulate } from './geometry/flat.ts';

export const REACH = 2000;

/** Land, squares and gardens. Heights differ slightly so the layers don't flicker. */
export function Ground({ area }: { area: Area }) {
  const layers = useMemo(
    () => ({
      squares: flatGeometry(area.squares.flatMap(triangulate)),
      greens: flatGeometry(area.greens.flatMap(triangulate)),
    }),
    [area],
  );
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[REACH * 2, REACH * 2]} />
        <meshLambertMaterial color={COLORS.land} />
      </mesh>
      <mesh geometry={layers.squares} position-y={0.02} receiveShadow>
        <meshLambertMaterial color={COLORS.square} />
      </mesh>
      <mesh geometry={layers.greens} position-y={0.06} receiveShadow>
        <meshLambertMaterial color={COLORS.green} />
      </mesh>
    </>
  );
}
