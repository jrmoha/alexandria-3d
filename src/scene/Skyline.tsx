import { useMemo } from 'react';
import type { Area } from '../shared/schema.ts';
import { buildingMaterial } from './Buildings.tsx';
import { COLORS } from './colors.ts';
import { tileGeometry } from './geometry/buildings.ts';
import { flatGeometry, ribbon } from './geometry/flat.ts';
import { groundMaterial } from './groundMaterial.ts';
import { roadsOnward, skyline } from './skyline.ts';

const asphalt = groundMaterial(COLORS.minor, 'asphalt');

/** The city beyond the map, in two draw calls. It fades into the haze. */
export function Skyline({ area }: { area: Area }) {
  const { blocks, roads } = useMemo(() => ({
    blocks: tileGeometry(skyline(area)),
    roads: flatGeometry(roadsOnward(area).flatMap((r) => ribbon(r.line, r.width))),
  }), [area]);
  return (
    <>
      <mesh geometry={blocks} material={buildingMaterial} receiveShadow />
      <mesh geometry={roads} material={asphalt} position-y={0.08} receiveShadow />
    </>
  );
}
