import { useMemo } from 'react';
import { Color, InstancedBufferAttribute, InstancedMesh, Object3D, PlaneGeometry } from 'three';
import { createShopMaterial } from './material.ts';
import { SHOP_KINDS } from './kinds.ts';
import { CLOTHS } from './outfits.ts';
import type { Shop } from './plan.ts';

const material = createShopMaterial();

/** Every shop window and street door on the map, in one draw call. */
export function Shops({ shops }: { shops: Shop[] }) {
  const mesh = useMemo(() => {
    const geometry = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
    geometry.setAttribute('shop', new InstancedBufferAttribute(
      new Float32Array(shops.flatMap((s) => [SHOP_KINDS.indexOf(s.kind), s.seed, ...s.size])), 4));
    geometry.setAttribute('front', new InstancedBufferAttribute(
      new Float32Array(shops.flatMap((s) => [{ none: 0, middle: 1, sides: 2 }[s.shutter], s.upper ? 1 : 0, s.look + s.wall * CLOTHS.length])), 3));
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
  }, [shops]);
  return <primitive object={mesh} />;
}
