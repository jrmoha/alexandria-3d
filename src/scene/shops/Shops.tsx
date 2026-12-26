import { useMemo } from 'react';
import { Color, InstancedBufferAttribute, InstancedMesh, Object3D, PlaneGeometry } from 'three';
import type { Area } from '../../shared/schema.ts';
import type { Dressed } from '../geometry/buildings.ts';
import { shopSigns } from '../labels.ts';
import { createShopMaterial } from './material.ts';
import { SHOP_KINDS, shopWindows } from './plan.ts';

const material = createShopMaterial();

/** Every shop window on the map, in one draw call. */
export function Shops({ area, dressed }: { area: Area; dressed: Dressed[] }) {
  const mesh = useMemo(() => {
    const shops = shopWindows(dressed, shopSigns(area), area.places);
    const geometry = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
    geometry.setAttribute('shop', new InstancedBufferAttribute(
      new Float32Array(shops.flatMap((s) => [SHOP_KINDS.indexOf(s.kind), s.seed, ...s.size])), 4));
    const all = new InstancedMesh(geometry, material, shops.length);
    const place = new Object3D();
    const color = new Color();
    shops.forEach(({ at, size, turn, color: paint }, i) => {
      place.position.set(at[0] + Math.sin(turn) * 0.02, at[1], at[2] + Math.cos(turn) * 0.02);
      place.rotation.y = turn;
      place.scale.set(size[0], size[1], 1);
      place.updateMatrix();
      all.setMatrixAt(i, place.matrix);
      all.setColorAt(i, color.set(paint));
    });
    all.computeBoundingSphere();
    all.receiveShadow = true;
    return all;
  }, [area, dressed]);
  return <primitive object={mesh} />;
}
