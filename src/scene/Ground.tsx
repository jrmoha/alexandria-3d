import { useLayoutEffect, useMemo } from 'react';
import type { Area } from '../shared/schema.ts';
import { COLORS } from './colors.ts';
import { city, groundMaterial } from './groundMaterial.ts';
import { promenade } from './shore.ts';
import { flatGeometry, triangulate } from './geometry/flat.ts';

export const REACH = 2000;

const land = groundMaterial(COLORS.land, 'dust');
const square = groundMaterial(COLORS.square, 'square');
const walk = groundMaterial('#c9bda2', 'paving');
const green = groundMaterial(COLORS.green, 'grass');

/** Land, squares and gardens. Heights differ slightly so the layers don't flicker. */
export function Ground({ area }: { area: Area }) {
  useLayoutEffect(() => {
    const { minX, maxX, minZ, maxZ } = area.bounds;
    city.value.set(minX, maxX, minZ, maxZ);
  }, [area]);
  const layers = useMemo(
    () => ({
      squares: flatGeometry(area.squares.flatMap(triangulate)),
      walk: flatGeometry(promenade(area)),
      greens: flatGeometry(area.greens.flatMap(triangulate)),
    }),
    [area],
  );
  return (
    <>
      <mesh rotation-x={-Math.PI / 2} material={land} receiveShadow>
        <planeGeometry args={[REACH * 2, REACH * 2]} />
      </mesh>
      <mesh geometry={layers.squares} position-y={0.02} material={square} receiveShadow />
      <mesh geometry={layers.walk} position-y={0.03} material={walk} receiveShadow />
      <mesh geometry={layers.greens} position-y={0.06} material={green} receiveShadow />
    </>
  );
}
