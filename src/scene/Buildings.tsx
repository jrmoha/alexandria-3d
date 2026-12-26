import { useMemo } from 'react';
import { createBuildingMaterial } from './buildingMaterial.ts';
import { buildingTiles, type Dressed } from './geometry/buildings.ts';

export const buildingMaterial = createBuildingMaterial();

export function Buildings({ dressed }: { dressed: Dressed[] }) {
  const tiles = useMemo(() => buildingTiles(dressed), [dressed]);
  return tiles.map((geometry) => (
    <mesh key={geometry.uuid} geometry={geometry} material={buildingMaterial} castShadow receiveShadow />
  ));
}
