import { useLayoutEffect, useMemo } from 'react';
import type { Area } from '../shared/schema.ts';
import { COLORS } from './colors.ts';
import { city, groundMaterial, openSquare, shore, walks } from './groundMaterial.ts';
import { groundsGeometry } from './grounds.ts';
import { promenade, shoreEdges } from './shore.ts';
import { flatGeometry, triangulate } from './geometry/flat.ts';
import { HALL } from './terminal.ts';

export const REACH = 2000;

/** The city goes on past the map this far, until the haze hides it. */
const AROUND = 700;

/** The middle of the open square in front of the station, and how far it reaches: not past the roads around it. */
const SQUARE = [103, -103, 27] as const;
/** Made up, like the wear on the houses: the short ways from the crossing by the tram and from the south end of the square to the station, and between those two. */
const WALKS: readonly [number, number, number, number][] = [[80, -121, 109, -111], [101, -78, 107.5, -113], [82, -121, 103, -80]];

const land = groundMaterial(COLORS.land, 'dust');
const square = groundMaterial(COLORS.square, 'square');
const walk = groundMaterial('#c9bda2', 'promenade');
const green = groundMaterial(COLORS.green, 'grass');
const yard = groundMaterial('#ffffff', 'asphalt');
yard.vertexColors = true;

/** Land, yards, squares and gardens. Heights differ slightly so the layers don't flicker. */
export function Ground({ area }: { area: Area }) {
  useLayoutEffect(() => {
    const { minX, maxX, minZ, maxZ } = area.bounds;
    city.value.set(minX - AROUND, maxX + AROUND, minZ - AROUND, maxZ + AROUND);
    if (area.buildings.some((b) => b.id === HALL)) {
      openSquare.value.set(...SQUARE);
      WALKS.forEach((way, i) => walks.value[i]!.set(...way));
    }
    const longest = shoreEdges(area).toSorted((a, b) => b.length - a.length)[0];
    if (longest) shore.value.set((longest.b[0] - longest.a[0]) / longest.length, (longest.b[1] - longest.a[1]) / longest.length);
  }, [area]);
  const layers = useMemo(
    () => ({
      yards: groundsGeometry(area),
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
      <mesh geometry={layers.yards} position-y={0.015} material={yard} receiveShadow />
      <mesh geometry={layers.squares} position-y={0.02} material={square} receiveShadow />
      <mesh geometry={layers.walk} position-y={0.03} material={walk} receiveShadow />
      <mesh geometry={layers.greens} position-y={0.06} material={green} receiveShadow />
    </>
  );
}
