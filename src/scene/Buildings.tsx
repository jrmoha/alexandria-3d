import { useMemo } from 'react';
import type { Area } from '../shared/schema.ts';
import { createBuildingMaterial } from './buildingMaterial.ts';
import { buildingTiles } from './geometry/buildings.ts';

const material = createBuildingMaterial();

export function Buildings({ buildings }: { buildings: Area['buildings'] }) {
  const tiles = useMemo(() => buildingTiles(buildings), [buildings]);
  return tiles.map((geometry) => (
    <mesh key={geometry.uuid} geometry={geometry} material={material} castShadow receiveShadow />
  ));
}
